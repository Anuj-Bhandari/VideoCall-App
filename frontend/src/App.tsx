import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

const URL = "http://localhost:3000";

export const App = () => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [lobby, setLobby] = useState(true);
  const [pc, setPc] = useState<RTCPeerConnection | null>(null);
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
  async function setupCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera access blocked:", err);
    }
  }
  setupCamera();
}, []);

  useEffect(() => {
    const s = io(URL);
    setSocket(s);

    s.on("lobby", () => setLobby(true));

    s.on("send-offer", async ({ roomId }) => {
      setLobby(false);
      const peerConnection = createPeerConnection(roomId, s);
      setPc(peerConnection);

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      s.emit("offer", { sdp: offer, roomId });
    });

    s.on("offer", async ({ sdp, roomId }) => {
      setLobby(false);
      const peerConnection = createPeerConnection(roomId, s);
      setPc(peerConnection);

      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      s.emit("answer", { sdp: answer, roomId });
    });

    s.on("answer", async ({ sdp }) => {
      setPc((currentPc) => {
        currentPc?.setRemoteDescription(new RTCSessionDescription(sdp));
        return currentPc;
      });
    });

    s.on("add-ice-candidate", ({ candidate }) => {
      setPc((currentPc) => {
        currentPc?.addIceCandidate(new RTCIceCandidate(candidate));
        return currentPc;
      });
    });

    return () => {
      s.disconnect();
      pc?.close();
    };
  }, []);

  const createPeerConnection = (roomId: string, s: Socket) => {
    const peerConnection = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
    });

    window.navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      stream.getTracks().forEach((track) => peerConnection.addTrack(track, stream));
    });

    peerConnection.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        s.emit("add-ice-candidate", { candidate: event.candidate, roomId });
      }
    };

    return peerConnection;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-500/30">
      {}
      <nav className="p-6 flex justify-between items-center max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
          <h1 className="text-xl font-bold tracking-tight bg-linear-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
           VideoCall App 
          </h1>
        </div>
        <div className="px-4 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-medium text-slate-400">
          {socket?.connected ? "SERVER LIVE" : "CONNECTING..."}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {}
          <div className="lg:col-span-8 relative aspect-video rounded-3xl overflow-hidden bg-slate-900 shadow-2xl border border-slate-800 ring-1 ring-white/5">
            {lobby ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center space-y-6">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                </div>
                <div className="text-center">
                  <h2 className="text-xl font-semibold">Searching for partners...</h2>
                  <p className="text-slate-500 text-sm mt-1">Make sure your camera is enabled</p>
                </div>
              </div>
            ) : (
              <video
                ref={remoteVideoRef}
                autoPlay
                className="w-full h-full object-cover"
              />
            )}
            
            {}
            <div className="absolute bottom-6 left-6">
              <span className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md text-xs font-semibold border border-white/10 uppercase tracking-widest">
                Remote Peer
              </span>
            </div>
          </div>

          {}
          <div className="lg:col-span-4 space-y-6">
            <div className="relative aspect-video lg:aspect-square rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-xl group">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 right-4 h-8 w-8 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="w-2 h-2 rounded-full bg-red-500" />
              </div>
              <div className="absolute bottom-4 left-4">
                <span className="px-2 py-1 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-bold uppercase tracking-tighter">
                  You
                </span>
              </div>
            </div>

            {/* Stats Card */}
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
              <h3 className="text-sm font-semibold mb-4 text-slate-400 uppercase tracking-wider">Session Info</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Status</span>
                  <span className={lobby ? "text-amber-400" : "text-emerald-400"}>
                    {lobby ? "In Lobby" : "In Call"}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Video Quality</span>
                  <span className="text-slate-300">Auto (HD)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};