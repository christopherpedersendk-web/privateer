const test=require('node:test');const assert=require('node:assert/strict');const {createGame}=require('./harness.cjs');
test('Economy benchmark compares peaceful, mixed and aggressive commissions',()=>{
 const results=[];
 for(const style of ['peaceful','mixed','aggressive']) {
  const game=createGame();
  const result=game.run(`(()=>{
    s.rng=45;const start=s.cash;
    function supply(days){while(s.grain<ration()*days&&s.cash>=9)campaignAction('ration');s.grain=Math.max(0,s.grain-ration()*days);}
    function tradingLeg(to){
      let quantity=0;
      for(let crate=0;crate<4;crate++){
        const opportunities=goods.map((g,i)=>({i,margin:Math.floor(marketAsk(to,i)*saleRate())-price(i)})).sort((a,b)=>b.margin-a.margin);
        const best=opportunities[0];if(best.margin<3||hold()>=capacity()||s.cash<price(best.i))break;
        handlePortTransaction('buy'+best.i);quantity++;
      }
      const route=DENMARK.lanes[s.p][to];let distance=0;for(let i=1;i<route.length;i++)distance+=gap(at(route[i-1]),at(route[i]));
      const days=Math.ceil(distance/85);supply(days);advance(days);s.p=to;
      for(let i=0;i<4;i++)while(s.cargo[i])handlePortTransaction('sell'+i);
    }
    function privateer(id){
      // Fixed battle outcome fixture. Ammo, repair, prize risk and service use normal rules.
      for(const [type,used] of [[1,8],[2,16]]){while(s.ammo[type]<used&&s.cash>=packPrices[type])handlePortTransaction('ammo'+type);s.ammo[type]=Math.max(0,s.ammo[type]-used);}
      s.hull=75;handlePortTransaction('repair');
      travel(false);engage({id,name:'Benchmark warship '+id,kind:'British warship'});s.fight.level=7;s.fight.h=70;s.fight.s=45;s.fight.c=15;surrender();resolvePrize('take');
      const prize=s.prizes.at(-1),days=prize.due-s.day;delete s.voyage;s.voyage=null;supply(days);advance(days);s.p=0;trackPrizes();fileDispatches();
      while(s.crew<24&&s.cash>=16)campaignAction('hire');
    }
    for(let round=0;round<3;round++){
      if('${style}'!=='aggressive'){tradingLeg(2);tradingLeg(0);}
      if('${style}'!=='peaceful')privateer(1000+round);
    }
    return {style:'${style}',cash:s.cash,net:s.cash-start,service:s.standing,grants:s.grants,losses:s.prizes.filter(p=>p.status==='Lost at sea').length,crew:s.crew};
  })()`);
  results.push(result);assert.ok(result.cash>0);assert.ok(result.crew>=6);
 }
 console.log('Controlled balance benchmark',JSON.stringify(results));
 assert.ok(results[0].net>0,'A cautious peaceful route must cover its supply costs');
 assert.equal(results[0].service,0);
 assert.ok(results[1].grants>0&&results[2].grants>0);
});
