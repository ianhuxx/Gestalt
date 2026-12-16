'use strict';
// Parameter illustrations, evaluated only when a visible control changes.
// X is frequency for Filter, input level for Drive, and time for the LFOs.
function responseShape(effect, x, a,b,c) {
    const tau=2*Math.PI;
    switch(effect){
        case 0:return a*Math.exp(-6.908*x*2/(.5+4.5*b))*(.7+.3*Math.sin(x*(78+c*167)));
        case 1:{
            const wave=Math.sin(tau*(.5+11.5*b)*x);
            return 1-a*(.5+.5*Motion.lerp(wave,Math.tanh(6*wave),c));
        }
        case 2:{
            const sweep=.5+.5*Math.sin(tau*x*(.05+3.95*b));
            return .5+.44*a*Math.sin(sweep*6+x*14)*(1-.6*c);
        }
        case 3:{
            const ratio=250**(x-a);
            const k=1/(.55*14**b);
            const magnitude=Math.abs(1-c-c*ratio*ratio)/Math.hypot(1-ratio*ratio,k*ratio);
            const blend=Math.min(1,30*(1-a)+c);
            return Motion.clip((36+20*Math.log10(Math.max(.0001,1+blend*(magnitude-1))))/54);
        }
        case 4:{
            const v=2*x-1;
            return .5+.5*Motion.lerp(v,Math.tanh(v*10**(1.2*b))*(.65+.35*c),a);
        }
        case 5:{
            const t=x*2/(.035*28**b);
            return t<.06 ? 1 : a*Math.pow(.88*c,Math.max(0,Math.floor(t)-1))*Math.exp(-30*(t%1));
        }
        case 6:return .5+a*(.045+.43*b)*Math.sin(tau*x*(.08+2.92*c));
        default:{
            const u=(x/(.03*20**b))%1;
            return .12+.76*a*(u<.1+.9*c?Math.min(1,u*40):0);
        }
    }
}
function paintResponse(){
    const canvas=$('responseGraph');
    if(!canvas?.clientWidth)return;
    const k=selectedFX,params=Motion.indices[k].map(i=>current[i]),on=fxOn[k];
    const stamp=[k,...params.map(v=>v.toFixed(3)),on,canvas.clientWidth,devicePixelRatio].join('/');
    if(canvas.stamp===stamp)return;
    canvas.stamp=stamp;
    const {w,h,g}=Paint.surface(canvas),color=on?fxColors[k]:'#888b90';
    const left=10,width=w-20,top=6,height=h-12;
    g.save();
    g.strokeStyle='#ffffff16';g.lineWidth=.6;
    for(let j=0;j<=20;j++)Paint.line(g,left+j*width/20,top,left+j*width/20,h-top,'#e4e4e620',.6);
    for(let j=0;j<=4;j++)Paint.line(g,left,top+j*height/4,w-left,top+j*height/4,'#e4e4e620',.6);
    if(k===3){
        const px=left+params[0]*width;
        Paint.line(g,px,0,px,h,color+'99',1);
    }
    const fill=g.createLinearGradient(0,0,0,h);
    fill.addColorStop(0,color+'44');fill.addColorStop(1,color+'02');
    g.beginPath();
    for(let i=0;i<=width;i++){
        const a=responseShape(k,i/width,...params);
        g.lineTo(left+i,top+height*(1-a));
    }
    g.strokeStyle=color;g.lineWidth=1.55;g.stroke();
    g.lineTo(w-left,h);g.lineTo(left,h);g.closePath();g.fillStyle=fill;g.fill();
    g.restore();
}
if(typeof module!=='undefined')module.exports=responseShape;
