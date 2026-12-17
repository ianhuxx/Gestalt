'use strict';
// Live controllers take ownership after movement. A switch can always release
// instantly, even when its starting value is already down.
const LiveControl = (() => {
    class Pickup {
        constructor(){this.reset()}
        reset(){this.start=[];this.owned=[];}
        accepts(id,value,immediate=false){
            if(value==null){
                this.start[id]=undefined;
                this.owned[id]=false;
                return false;
            }
            if(this.start[id]===undefined)this.start[id]=value;
            if(immediate||Math.abs(this.start[id]-value)>=.015)this.owned[id]=true;
            return !!this.owned[id];
        }
    }
    const released=(rows,values,channel)=>Motion.releaseEvents(rows,values,channel);
    function idleRack(rows,knobs){
        const safe=knobs.slice();
        for(const r of rows)if(r.enabled&&r.mode==='switch'&&r.d<Motion.external)safe[r.d]=r.lo;
        return safe;
    }
    function readRack(text){
        const parts=text.split(',');
        if(parts.length!==32||!parts.every(x=>/^\d+$/.test(x)&&+x<=10000))throw Error('Invalid rack response');
        const v=parts.map(x=>Number(x)/10000);
        return {knobs:v.slice(0,24),fxOn:v.slice(24).map(x=>x>=.5)};
    }
    return {Pickup,released,idleRack,readRack};
})();
if(typeof module!=='undefined')module.exports=LiveControl;
