import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import pg from 'pg';

const derive = promisify(scrypt);
const units = ['points', 'stars'];
const cookie = 'kbo_team_session';
const sessionSeconds = 60 * 60 * 24 * 7;
let pool, schema;

class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const fail = (message, status) => { throw new RequestError(message, status); };
const digest = value => createHash('sha256').update(value).digest('hex');
const cleanId = value => {
  const id = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!/^[A-Z0-9_가-힣-]{2,24}$/.test(id)) fail('아이디는 한글·영문·숫자·_·-로 2~24자 입력하세요.');
  return id;
};
const passwordInput = value => {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) fail('비밀번호를 8~128자로 입력하세요.');
  return value;
};
async function encodePassword(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + (await derive(passwordInput(password), salt, 64)).toString('hex');
}
async function verifyPassword(password, encoded) {
  const test = await encodePassword(password, encoded.split(':')[0]);
  if (!timingSafeEqual(Buffer.from(test), Buffer.from(encoded))) fail('아이디 또는 비밀번호를 확인하세요.', 401);
}
const accountView = row => ({ id: row.login, accountKey: row.id, revision: row.revision, offset: row.ledger, data: {
  ...row.save, currency: Object.fromEntries(units.map(unit => [unit, row.save.currency[unit]+row.ledger[unit]])),
} });

async function database() {
  if (!process.env.DATABASE_URL) fail('계정 서버의 데이터베이스가 연결되지 않았습니다.', 503);
  if(!pool){
    pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:5000});
    pool.on('error',error=>console.error('Idle team database connection failed',error.code??error.name));
  }
  schema ??= pool.query(`
    CREATE TABLE IF NOT EXISTS kbo_accounts (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      login text UNIQUE NOT NULL, password text NOT NULL, save jsonb NOT NULL,
      ledger jsonb NOT NULL DEFAULT '{"points":0,"stars":0}', revision integer NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS kbo_sessions (
      token text PRIMARY KEY, account bigint NOT NULL REFERENCES kbo_accounts(id),
      expires timestamptz NOT NULL
    );
    CREATE TABLE IF NOT EXISTS kbo_gifts (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      sender bigint NOT NULL REFERENCES kbo_accounts(id), recipient bigint NOT NULL REFERENCES kbo_accounts(id),
      unit text NOT NULL, amount bigint NOT NULL CHECK (amount > 0),
      status text NOT NULL DEFAULT 'pending', created timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS kbo_hidden_gifts (
      account bigint NOT NULL REFERENCES kbo_accounts(id),
      gift bigint NOT NULL REFERENCES kbo_gifts(id),
      PRIMARY KEY (account, gift)
    );
    CREATE INDEX IF NOT EXISTS kbo_gift_recipient ON kbo_gifts(recipient, id DESC);
    CREATE INDEX IF NOT EXISTS kbo_gift_sender ON kbo_gifts(sender, id DESC);
  `).catch(error => { schema = undefined; throw error; });
  await schema;
  return pool;
}
function verifySave(save) {
  if (!save || !Array.isArray(save.myPlayers) || !save.manager ||
      !units.every(unit => Number.isSafeInteger(save.currency?.[unit]) && save.currency[unit]>=0)) {
    fail('팀 저장 데이터가 올바르지 않습니다.');
  }
}
const who = (db, login) => db.query('SELECT * FROM kbo_accounts WHERE login=$1', [login]).then(r=>r.rows[0]);
async function settings(db, account) {
  const {rows: gifts} = await db.query(`SELECT g.id, s.login AS sender, r.login AS recipient, g.unit, g.amount, g.status,
    g.recipient=$1 AS incoming FROM kbo_gifts g
    JOIN kbo_accounts s ON s.id=g.sender JOIN kbo_accounts r ON r.id=g.recipient
    WHERE (g.sender=$1 OR g.recipient=$1)
      AND NOT EXISTS (SELECT 1 FROM kbo_hidden_gifts h WHERE h.account=$1 AND h.gift=g.id)
    ORDER BY (g.status='pending') DESC, g.id DESC LIMIT 100`, [account.id]);
  return {id:account.login, offset:account.ledger, gifts};
}

export async function POST(request) {
  let db, started=false;
  try {
    if (request.headers.get('origin') && new URL(request.headers.get('origin')).host !== new URL(request.url).host) fail('요청 출처를 확인하세요.', 403);
    const input = await request.json().catch(()=>fail('요청 형식을 확인하세요.'));
    if (!input || typeof input.action!=='string') fail('요청 형식을 확인하세요.');
    db = await (await database()).connect();
    let response, nextToken;
    const begin = async () => {await db.query('BEGIN');started=true;};
    if (input.action==='register' || input.action==='login') {
      const login=cleanId(input.id);
      let account;
      if(input.action==='register') {
        verifySave(input.data);
        const password=await encodePassword(input.password);
        account=(await db.query('INSERT INTO kbo_accounts(login,password,save) VALUES($1,$2,$3) RETURNING *',[login,password,input.data])).rows[0];
      } else {
        account=await who(db,login);
        await verifyPassword(input.password,account?.password ?? ('0'.repeat(32)+':'+ '0'.repeat(128)));
        if(!account)fail('아이디 또는 비밀번호를 확인하세요.',401);
      }
      nextToken=randomBytes(32).toString('hex');
      await db.query("INSERT INTO kbo_sessions(token,account,expires) VALUES ($1,$2,now()+interval '7 days')",[digest(nextToken),account.id]);
      response=accountView(account);
    } else {
      const token=request.cookies.get(cookie)?.value;
      if(!token)fail('다시 로그인하세요.',401);
      const active=(await db.query('SELECT account FROM kbo_sessions WHERE token=$1 AND expires>now()',[digest(token)])).rows[0];
      if(!active||active.account!==input.accountKey)fail('다시 로그인하세요.',401);
      if(input.action==='logout'){
        await db.query('DELETE FROM kbo_sessions WHERE token=$1',[digest(token)]);
        nextToken='';
        response={};
      } else if(input.action==='save'){
        verifySave(input.data);
        if(!units.every(unit=>Number.isSafeInteger(input.offset?.[unit])))fail('재화 저장 정보를 확인하세요.');
        const save={...input.data,currency:Object.fromEntries(units.map(unit=>[unit,input.data.currency[unit]-input.offset[unit]]))};
        if(!units.every(unit=>Number.isSafeInteger(save.currency[unit])))fail('재화 저장 정보를 확인하세요.');
        const {rows}=await db.query(`UPDATE kbo_accounts SET save=$1, revision=revision+1
          WHERE id=$2 AND revision=$3
          AND ($1::jsonb->'currency'->>'points')::numeric + (ledger->>'points')::numeric BETWEEN 0 AND 9007199254740991
          AND ($1::jsonb->'currency'->>'stars')::numeric + (ledger->>'stars')::numeric BETWEEN 0 AND 9007199254740991
          RETURNING revision, ledger AS offset`,[save,active.account,input.revision]);
        if(!rows.length)fail('팀 정보 또는 재화가 변경되었습니다. 다시 로그인해 최신 기록을 불러오세요.',409);
        response=rows[0];
      } else if(input.action==='hide'){
        if(!/^\d{1,18}$/.test(String(input.giftId)))fail('나눔 요청을 확인하세요.');
        const {rowCount}=await db.query(`INSERT INTO kbo_hidden_gifts(account,gift)
          SELECT $1,id FROM kbo_gifts
          WHERE id=$2 AND (sender=$1 OR recipient=$1) AND status<>'pending'
          ON CONFLICT (account,gift) DO UPDATE SET gift=EXCLUDED.gift`,[active.account,input.giftId]);
        if(!rowCount)fail('처리가 끝난 내 나눔 내역만 숨길 수 있습니다.',409);
        const {rows}=await db.query('SELECT * FROM kbo_accounts WHERE id=$1',[active.account]);
        response=await settings(db,rows[0]);
      } else if(input.action==='settings'){
        const {rows}=await db.query('SELECT * FROM kbo_accounts WHERE id=$1',[active.account]);
        response=await settings(db,rows[0]);
      } else if(['update','send','accept','decline','cancel'].includes(input.action)){
        const {rows}=await db.query('SELECT * FROM kbo_accounts WHERE id=$1',[active.account]);
        const current=rows[0];
        if(input.action==='update')await verifyPassword(input.password,current.password);
        const recipient=input.action==='send'?await who(db,cleanId(input.recipient)):null;
        if(input.action==='send'){
          await verifyPassword(input.recipientPassword,recipient?.password ?? ('0'.repeat(32)+':'+ '0'.repeat(128)));
          if(!recipient||recipient.id===current.id)fail('받는 구단 정보를 확인하세요.');
        }
        const replacement=input.action==='update'&&input.newPassword?await encodePassword(input.newPassword):current.password;
        await begin();
        let account;
        if(input.action==='update'){
          account=(await db.query('UPDATE kbo_accounts SET login=$1,password=$2 WHERE id=$3 AND password=$4 RETURNING *',
            [cleanId(input.id),replacement,current.id,current.password])).rows[0];
          if(!account)fail('계정 정보가 변경되었습니다. 다시 로그인하세요.',409);
          if(input.newPassword)await db.query('DELETE FROM kbo_sessions WHERE account=$1 AND token<>$2',[current.id,digest(token)]);
        } else if(input.action==='send'){
          const {unit,amount}=input;
          if(!units.includes(unit)||!Number.isSafeInteger(amount)||amount<=0)fail('나눌 재화와 수량을 확인하세요.');
          account=(await db.query('SELECT * FROM kbo_accounts WHERE id=$1 FOR UPDATE',[current.id])).rows[0];
          if(account.password!==current.password)fail('계정 정보가 변경되었습니다. 다시 로그인하세요.',409);
          const pending=(await db.query("SELECT COALESCE(sum(amount),0) AS total FROM kbo_gifts WHERE sender=$1 AND unit=$2 AND status='pending'",[current.id,unit])).rows[0];
          if(accountView(account).data.currency[unit]-Number(pending.total)<amount)fail('대기 중인 요청을 포함하면 보유 재화가 부족합니다.');
          await db.query('INSERT INTO kbo_gifts(sender,recipient,unit,amount) VALUES($1,$2,$3,$4)',[current.id,recipient.id,unit,amount]);
        } else {
          if(!/^\d{1,18}$/.test(String(input.giftId)))fail('나눔 요청을 확인하세요.');
          const gift=(await db.query('SELECT * FROM kbo_gifts WHERE id=$1 FOR UPDATE',[input.giftId])).rows[0];
          const party=input.action==='cancel'?'sender':'recipient';
          if(!gift||gift[party]!==current.id||gift.status!=='pending')fail('처리할 수 있는 나눔 요청이 없습니다.',409);
          if(input.action==='accept'){
            const {rows: parties}=await db.query('SELECT * FROM kbo_accounts WHERE id IN ($1,$2) ORDER BY id FOR UPDATE',[gift.sender,gift.recipient]);
            const sender=parties.find(row=>row.id===gift.sender), recipient=parties.find(row=>row.id===gift.recipient);
            const {unit}=gift, amount=Number(gift.amount);
            if(accountView(sender).data.currency[unit]<amount)fail('보낸 구단의 재화가 부족합니다.');
            for(const [row,delta] of [[sender,-amount],[recipient,amount]]){
              const ledger={...row.ledger,[unit]:row.ledger[unit]+delta};
              if(!Number.isSafeInteger(accountView(row).data.currency[unit]+delta)||!Number.isSafeInteger(ledger[unit]))fail('재화 보유 한도를 초과했습니다.');
              await db.query('UPDATE kbo_accounts SET ledger=$1 WHERE id=$2',[ledger,row.id]);
              if(row.id===current.id)account={...row,ledger};
            }
          } else account=current;
          const status={accept:'accepted',decline:'declined',cancel:'cancelled'}[input.action];
          await db.query('UPDATE kbo_gifts SET status=$1 WHERE id=$2',[status,gift.id]);
        }
        await db.query('COMMIT');
        started=false;
        const latest=(await db.query('SELECT * FROM kbo_accounts WHERE id=$1',[account.id])).rows[0];
        response=await settings(db,latest);
      } else fail('지원하지 않는 요청입니다.');
    }
    const headers={'Cache-Control':'no-store'};
    if(nextToken!==undefined)headers['Set-Cookie']=`${cookie}=${nextToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${nextToken?sessionSeconds:0}${new URL(request.url).protocol==='https:'?'; Secure':''}`;
    return Response.json(response,{headers});
  } catch(error) {
    if(started)await db?.query('ROLLBACK').catch(()=>{});
    if(error.code==='23505')return Response.json({error:'이미 사용 중인 아이디입니다.'},{status:409});
    if(!(error instanceof RequestError))console.error('Team API failed',error.code ?? error.name);
    return Response.json({error:error instanceof RequestError?error.message:'계정 서버에 연결할 수 없습니다.'},{status:error.status||500});
  } finally {db?.release();}
}
