// How two devices find a way to each other. STUN tells a device how the outside sees it, which is enough for
// most homes. When both sides sit behind a strict network (many phones, offices and some homes), nothing but a
// relay (TURN) gets through. The one PeerJS used to offer no longer exists, so one has to be entered here.
export const RELAY: RTCIceServer[] = [];

export const ICE: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    ...RELAY,
  ],
};
