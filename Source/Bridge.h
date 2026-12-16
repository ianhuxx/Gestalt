#pragma once
#include <juce_core/juce_core.h>
#include <BinaryData.h>
#include <array>
#include <mutex>
#include <charconv>
#include <string_view>
namespace gestalt {
using std::size_t;
struct Frame {
    std::array<int,37> values{};
    double time=-10000;
    Frame(){values.fill(-1);}
    bool live() const {return juce::Time::getMillisecondCounterHiRes()-time<430.;}
};
inline bool parseMotion(std::string_view input,Frame& out){
    Frame next;
    for(size_t i=0;i<next.values.size();++i){
        int v=0;
        const auto last=input.data()+input.size();
        const auto r=std::from_chars(input.data(),last,v);
        if(r.ec!=std::errc{} || v < -1 || v > ((i>=24&&i<32)?1:10000))return false;
        const bool final=(i+1==next.values.size());
        if(final ? r.ptr!=last : (r.ptr==last||*r.ptr!=','))return false;
        next.values[i]=v;
        if(!final)input.remove_prefix(size_t(r.ptr-input.data())+1);
    }
    next.time=juce::Time::getMillisecondCounterHiRes();out=next;return true;
}
// A small, single-purpose loopback endpoint. Only created by the editor button.
// The audio thread never calls this object. A separate instance has a separate token.
class Bridge final : private juce::Thread {
    juce::StreamingSocket server;
    juce::String host,path;
    std::mutex guard;
    Frame recent;
    static bool writeBytes(juce::StreamingSocket& socket, const char* p, int size){
        while(size>0){
            if(socket.waitUntilReady(false,150)!=1)return false;
            const int count=socket.write(p,std::min(4096,size));
            if(count<=0)return false;
            p+=count;size-=count;
        }
        return true;
    }
    bool serve(juce::StreamingSocket& socket){
        char bytes[8193]{};int n=0;
        const auto start=juce::Time::getMillisecondCounterHiRes();
        while(!threadShouldExit()&&n<8192&&juce::Time::getMillisecondCounterHiRes()-start<360){
            const int status=socket.waitUntilReady(true,30);
            if(status<0)return false;
            if(status==0)continue;
            int count=socket.read(bytes+n,8192-n,false);
            if(count<=0)return false;
            n+=count;
            if(std::string_view(bytes,(size_t)n).find("\r\n\r\n")!=std::string_view::npos)break;
        }
        if(threadShouldExit())return false;
        const auto req=juce::String::fromUTF8(bytes,n);
        if(!req.contains("\r\n\r\n"))return false;
        const auto lower=req.toLowerCase();
        if(!lower.contains("\r\nhost: "+host+"\r\n"))return false;
        const auto first=req.upToFirstOccurrenceOf("\r\n",false,false);
        const bool page=first=="GET "+path+"index.html HTTP/1.1";
        bool ok=false;
        const auto prefix="POST "+path+"motion?";
        if(first.startsWith(prefix)&&first.endsWith(" HTTP/1.1")&&lower.contains("\r\norigin: http://"+host+"\r\n")){
            Frame f;
            auto query=first.substring(prefix.length()).upToFirstOccurrenceOf(" ",false,false).toStdString();
            if(parseMotion(query,f)){
                const std::lock_guard<std::mutex> lock(guard);
                recent=f;ok=true;
            }
        }
        juce::String header=page?"HTTP/1.1 200 OK":ok?"HTTP/1.1 204 No Content":"HTTP/1.1 404 Not Found";
        const bool reuse=ok&&!lower.contains("\r\nconnection: close");
        header+=(reuse?"\r\nConnection: keep-alive":"\r\nConnection: close");
        header+="\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\n";
        if(page) header+="Content-Type: text/html; charset=utf-8\r\nContent-Length: "+juce::String(BinaryData::Gestalt_htmlSize)+"\r\n";
        else if(!ok)header+="Content-Length: 0\r\n";
        header+="\r\n";
        if(!writeBytes(socket,header.toRawUTF8(),(int)header.getNumBytesAsUTF8()))return false;
        if(page)writeBytes(socket,BinaryData::Gestalt_html,BinaryData::Gestalt_htmlSize);
        return reuse;
    }
    void run() override {
        while(!threadShouldExit()){
            std::unique_ptr<juce::StreamingSocket> client(server.waitForNextConnection());
            if(client){while(!threadShouldExit()&&serve(*client)){}}
            else if(!threadShouldExit())wait(40);
        }
    }
public:
    Bridge():Thread("Gestalt local motion"){}
    ~Bridge() override {signalThreadShouldExit();server.close();stopThread(2000);}
    juce::String open(){
        if(!isThreadRunning()){
            bool bound=false;
            for(int i=0;i<12&&!bound;++i)bound=server.createListener(juce::Random::getSystemRandom().nextInt(juce::Range<int>(20000,48000)),"127.0.0.1");
            if(!bound)return {};
            const int port=server.getBoundPort();
            if(port<=0){server.close();return {};}
            host="127.0.0.1:"+juce::String(port);
            path="/"+juce::Uuid().toString().toLowerCase()+"/";
            if(!startThread()){server.close();return {};}
        }
        return "http://"+host+path+"index.html";
    }
    Frame snapshot(){
        const std::lock_guard<std::mutex> lock(guard);
        return recent;
    }
};
} // namespace gestalt
