'use strict';
// Inspect exactly the packets used to make the export. VP8 has no B-frames.
// This clock is for silent review only. Live controls never wait for a decoder.
class ProofPlayer {
    constructor(result, canvas, update, fail) {
        this.clip=result;
        this.canvas=canvas;
        const {width,height}=result;
        const scale=Math.min(1,1000/width,600/height);
        canvas.width=Math.round(width*scale);
        canvas.height=Math.round(height*scale);
        this.ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
        this.update=update;
        this.fail=fail;
        this.queue=[];
        this.step=1000/result.fps;
        this.limit=result.fps===60?12:8;
        this.tick=this.tick.bind(this);
        this.session=0;
        this.running=false;
    }
    close() {
        ++this.session;
        cancelAnimationFrame(this.raf);
        this.running=false;
        if(this.decoder && this.decoder.state!=='closed')this.decoder.close();
        for(const frame of this.queue)frame.close();
        this.queue.length=0;
    }
    reset(){
        this.close();
        const session=this.session;
        this.sent=this.shown=this.stalls=0;
        this.base=this.next=this.pausedAt=null;
        this.flushing=false;
        this.drained=false;
        this.primed=false;
        this.slowFrames=0;this.lastTick=null;
        const failed=err=>{
            if(session!==this.session)return;
            this.close();
            this.fail(err);
        };
        this.decoder=new VideoDecoder({
            output:frame=>{
                if(session!==this.session)frame.close();
                else this.queue.push(frame);
            },error:failed
        });
        this.decoder.configure({codec:'vp8',codedWidth:this.clip.width,codedHeight:this.clip.height,optimizeForLatency:true});
        this.failed=failed;
        this.fill();
        this.resume();
    }
    fill(){
        const {frames}=this.clip;
        while(this.sent<frames.length && this.sent-this.shown<this.limit){
            const i=this.sent++,p=frames[i];
            this.decoder.decode(new EncodedVideoChunk({
                type:p.key?'key':'delta',timestamp:p.timestamp,data:p.bytes,
                duration:Math.round((i+1)*1e6/this.clip.fps)-p.timestamp
            }));
        }
        if(this.sent===frames.length&&!this.flushing){
            const generation=this.session;
            this.flushing=true;
            this.decoder.flush().then(()=>{
                if(this.session===generation)this.drained=true;
            },this.failed);
        }
    }
    pause(){
        if(!this.running)return;
        this.pausedAt=performance.now();
        this.running=false;
        cancelAnimationFrame(this.raf);
    }
    resume(){
        if(this.running)return;
        if(this.base!==null && this.pausedAt!==null)
            this.base+=performance.now()-this.pausedAt;
        this.pausedAt=null;
        this.next=this.lastTick=null;
        this.running=true;
        this.raf=requestAnimationFrame(this.tick);
    }
    tick(now){
        if(!this.running)return;
        try{
            if(this.lastTick!==null && now-this.lastTick>125)++this.slowFrames;
            this.lastTick=now;
            if(this.queue.length>=Math.min(5,this.clip.frames.length)||this.drained)this.primed=true;
            if(this.primed && (this.next===null||now>=this.next-2)){
                if(!this.queue.length){
                    if(this.drained)throw Error('Missing decoded picture');
                    this.stalls++;
                }else{
                    const frame=this.queue.shift();
                    try{
                        if(frame.timestamp!==this.clip.frames[this.shown].timestamp)throw Error('Unexpected picture order');
                        this.ctx.drawImage(frame,0,0,this.canvas.width,this.canvas.height);
                    }finally{frame.close()}
                    ++this.shown;
                    this.base??=now;
                    // A late refresh extends silent review instead of discarding the next picture.
                    this.next=Math.max((this.next??now)+this.step,now+this.step*.5);
                    const done=this.shown===this.clip.frames.length;
                    if(done || this.shown===1 || this.shown%6===0)
                        this.update(this.shown,done,now-this.base,this.stalls);
                    if(done){this.close();return}
                    this.fill();
                }
            }
            this.raf=requestAnimationFrame(this.tick);
        }catch(err){this.failed(err)}
    }
}
function proof(result){
    if(!window.VideoDecoder||!window.EncodedVideoChunk){
        $('modal').close();
        notice('Saved WebM · Preview requires WebCodecs decoding.');
        return;
    }
    const modal=$('modal');
    const {width,height,fps,frames}=result;
    dialog('Rendered take','<canvas id="proofImage"></canvas><video id="proofVideo" controls playsinline hidden></video><div class="proofBar"><button id="proofMode">Play file</button><button id="proofPlay">Pause</button><progress id="proofMeter"></progress><output id="proofFrames"></output><button id="proofDone" class="hot">Done</button></div><p id="proofStats" role="status"></p>');
    modal.classList.add('cinema');
    const play=$('proofPlay'),meter=$('proofMeter'),count=$('proofFrames'),info=$('proofStats');
    const video=$('proofVideo'),toggle=$('proofMode'),image=$('proofImage');
    let url;
    toggle.textContent=result.hasAudio?'Play with sound':'Play file';
    meter.max=frames.length;
    const report=(n,done,elapsed,stalls)=>{
        meter.value=n;
        count.textContent=n+' / '+frames.length;
        if(!done){
            if(player.slowFrames>=3||stalls>=15)
                info.textContent='Slow review · '+(result.hasAudio?'Play with sound':'Play file')+' for real-time playback.';
            return;
        }
        play.textContent='Replay';
        const actual=elapsed>0?((n-1)*1000/elapsed).toFixed(1):'–';
        info.textContent=width+' × '+height+'   ·   '+fps+' fps file   ·   '+actual+' fps preview   ·   '+stalls+' buffer waits'+(result.hasAudio?'   ·   Stereo mix in file':'');
    };
    const failed=()=>{play.disabled=true;info.textContent='Preview unavailable. Your WebM has been exported.'};
    const player=new ProofPlayer(result,$('proofImage'),report,failed);
    function start(){
        info.textContent=width+' × '+height+'   ·   '+fps+' fps   ·   '+(result.hasAudio?'Stereo mix saved':'Saved WebM')+'   /   Silent review';
        play.textContent='Pause';
        try{player.reset()}catch{player.close();failed()}
    }
    play.onclick=()=>{
        if(player.running){player.pause();play.textContent='Play'}
        else if(player.shown===frames.length)start();
        else {player.resume();play.textContent='Pause'}
    };
    // The browser media player follows real time. Frame review can run slower
    // and always stays silent so it never drifts against an audible clock.
    toggle.onclick=()=>{
        const realTime=video.hidden;
        video.hidden=!realTime;
        image.hidden=play.hidden=meter.hidden=count.hidden=realTime;
        if(realTime){
            player.pause();
            toggle.textContent='Frame review';
            info.textContent='Real-time playback · Use Frame review to see every frame.';
            if(!url)video.src=url=URL.createObjectURL(result.blob);
            video.play().catch(()=>{if(!video.hidden)info.textContent='Press play in the video controls.'});
        }else{
            video.pause();
            toggle.textContent=result.hasAudio?'Play with sound':'Play file';
            start();
        }
    };
    $('proofDone').onclick=()=>modal.close();
    modal.addEventListener('close',()=>{
        player.close();
        if(url){
            video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);
        }
        modal.classList.remove('cinema');
        $('body').replaceChildren();
    },{once:true});
    start();
}

if(typeof module!=='undefined'&&module.exports)module.exports=ProofPlayer;
