export const TEAM_PACK_GRADES=['SPECIAL','HERO','PLATINUM'];
export const teamPackPool=(database,team)=>database.filter(c=>c.team===team&&!c.legendKind&&TEAM_PACK_GRADES.includes(c.grade));
