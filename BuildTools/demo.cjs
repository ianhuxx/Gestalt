
'use strict';
// Dry performance, then the same figure through the rack.
const DSP=require('../Web/dsp.js');
const sr=48000,frames=sr*9;
const p=[.16,0,.14,.86,.36,.28,.17,.26,.52,.3,.25,0,.09,.25,.76,.23,.65,.45,.2,.41,.17,0,.4,.8,0,0,0,0,0,0,0,0];
const dsp=new DSP(sr,p);
const audioData=new ArrayBuffer(44+4*frames),view=new DataView(audioData);
const tag=(offset,t)=>{for(let i=0;i<t.length;i++)view.setUint8(offset+i,t.charCodeAt(i))};
tag(0,'RIFF');view.setUint32(4,36+frames*4,true);tag(8,'WAVEfmt ');view.setUint32(16,16,true);
view.setUint16(20,1,true);view.setUint16(22,2,true);view.setUint32(24,sr,true);
view.setUint32(28,4*sr,true);view.setUint16(32,4,true);view.setUint16(34,16,true);
tag(36,'data');view.setUint32(40,frames*4,true);
const [left,right,a,b]=Array.from({length:4},()=>new Float32Array(128));
const notes=[50,57,62,64,65,72,69,64,46,53,60,62,69,67,65,60];
let peak=0;
for(let at=0;at<frames;at+=128){
    const t=at/sr;
    if(t>=4)p.fill(1,24);
    p[21]=(t>4.91&&t<5.53||t>6.86&&t<7.57)?1:0;
    p[22]=Math.log((t<6?125:62.5)/30)/Math.log(20);
    p[3]=.68+.2*Math.cos(t*2.4);
    for(let j=0;j<128;j++){
        const now=(at+j)/sr;
        const beat=Math.floor(now*4);
        let x=0,y=0;
        for(let i=Math.max(0,beat-4);i<=Math.min(beat,31);i++){
            const u=now-i*.25,ff=440*2**((notes[i%16]-69)/12),angle=2*Math.PI*ff*u;
            const env=.26*(1-Math.exp(-u*760))*Math.exp(-u*6.5);
            const bell=env*(Math.sin(angle+.85*Math.sin(2*angle)*Math.exp(-u*12))+.25*Math.sin(3*angle));
            const bass=i%4===0?.22*Math.sin(angle*.5)*Math.exp(-u*3.7)*(1-Math.exp(-200*u)):0;
            x+=bell*(i%2?1:.8)+bass;y+=bell*(i%2?.8:1)+bass;
        }
        left[j]=x;right[j]=y;
    }
    dsp.process(left,right,a,b,p);
    for(let j=0;j<128&&at+j<frames;j++)for(let ch=0;ch<2;ch++){
        const sig=(ch?b:a)[j]*Math.min(1,(frames-at-j)/(sr*.4));
        peak=Math.max(peak,Math.abs(sig));
        view.setInt16(44+4*(at+j)+2*ch,Math.round(32767*sig),true);
    }
}
if(!(peak>0&&peak<1))throw Error('Invalid peak');
console.log('Demo peak '+peak.toFixed(3));
require('node:fs').writeFileSync('Gestalt-Stutter.wav',new Uint8Array(audioData));
