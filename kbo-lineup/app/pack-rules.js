export const TEAM_PACK_GRADES=['SPECIAL','HERO','PLATINUM'];
export const teamPackPool=(database,team)=>database.filter(c=>c.team===team&&!c.legendKind&&TEAM_PACK_GRADES.includes(c.grade));
export const YEAR_PACK={id:'single_year',name:'단일연도 선택팩',stars:500};
export const yearPackPool=(database,year)=>Number.isInteger(Number(year))&&String(year).trim()!==''?database.filter(c=>c.year===Number(year)&&!c.legendKind&&TEAM_PACK_GRADES.includes(c.grade)):[];
export const packYears=database=>[...new Set(database.filter(c=>!c.legendKind&&TEAM_PACK_GRADES.includes(c.grade)).map(c=>c.year))].sort((a,b)=>b-a);
