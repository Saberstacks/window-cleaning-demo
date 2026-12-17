// From picture to live scene. The scene underneath is already drawn in the very state the picture shows (asleep, or finished), so the fade is not seen.
export function reveal({stage,still,view}){ const P=document.getElementById('poster'); if(!P) return; stage.classList.add('live'); if(still||view) P.remove(); else setTimeout(()=>{ if(stage.classList.contains('live')) P.remove(); },900); }
