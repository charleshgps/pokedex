// Times montados no próprio teste, pra luta não depender de sorte.
const F=(name,types,o={})=>({name,types,hp:o.hp||100,spd:o.spd||50,cur:o.cur,moves:o.moves||[{name:'Tapa',power:40,type:'normal',damageClass:'physical'}]});
const M=(name,type,power)=>({name,type,power,damageClass:'physical'});
const setTeams=async(p,U,t1,t2)=>{ if(!(await p.evaluate(()=>location.hash)).includes('batalha')) await p.goto(U+'#batalha'); await p.evaluate(async([a,b])=>{ await team1.ready; await team2.ready;
  const mk=(f,i)=>({name:f.name,id:i+1,sprite:'',types:f.types,stats:{hp:f.hp,atk:80,def:80,satk:80,sdef:80,spd:f.spd},moves:f.moves,maxHp:f.hp*3,currentHp:f.cur??f.hp*3});
  [[team1,a,0],[team2,b,1]].forEach(([team,list,n])=>{ team.roster=list.map(mk); team.activeIndex=0; renderFighterCard(battleSides[n].card,team.roster[0]); renderRosterStrip(battleSides[n].strip,team); }); updateFightButtonState(); },[t1,t2]); };
const start=async(p,level='medium')=>{ await p.click('#battleStylePlay'); await p.click('#level-'+level); await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])',{timeout:20000}); };
const turn=async(p,sel='#playPanel .move-btn >> nth=0')=>{ await p.click(sel); await p.waitForFunction(()=>document.getElementById('playPanel').hidden||!document.getElementById('playPanel').classList.contains('play-busy'),null,{timeout:20000}); };
const hp=(p)=>p.evaluate(()=>[team1,team2].map(t=>t.roster.map(f=>f.currentHp)));
const log=(p)=>p.textContent('#battleLog');

module.exports = { F, M, setTeams, start, turn, hp, log };
