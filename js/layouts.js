// Two compositions, plain numbers (no three.js, so the labels can be placed before anything heavy arrives).
export const LAYOUTS={
  wide:{ fov:36, cam:[0,.35,6.4], look:[0,.05,0], C:[-5.2,2.9,-50], n:[-.26,.70,.665], spin:.9, R:48, av:{s:.899,r:[-.08,.73,-.30]}, at:[.133,.580,0], blade:[.326,.004,.028], way:{C:[.23,-1.02,-2.70],A:[.05,.012,-.05],B:[-.02,.020,-.10],D:[0,.008,.010],w:.21,ph:-2.4,s:.49},   // way: the van, idling broadside
    // ndc x, ndc y, height above the plane, radius on screen (fraction of frame height)
    P:{ homes:[-.79,.285,1.5,.074], reviews:[.70,-.815,1.5,.054] },      // two quiet worlds, far apart: Services and Reviews
    quiet:[[-.90,.95,.50,.26],[-.72,-.75,.72,.62],[.62,-.96,.62,.36]] },
  tall:{ gain:1.35, fov:44, cam:[0,.3,7.2], look:[0,.0,0], C:[3.4,6.6,-62], n:[-.50,.46,.74], spin:1.1, R:38, av:{s:.60,r:[-.08,.70,-.26]}, at:[-.18,.76,0], blade:[.218,.011,.019],
    P:{ homes:[-.66,.50,1,.036], reviews:[.68,.53,1,.034] },
    quiet:[[-.3,1.0,1.4,.24],[0,-.78,1.9,.62]] } };
// a phone held sideways: same picture, planets moved clear of the words
LAYOUTS.low={ ...LAYOUTS.wide, way:{C:[0,-1.50,-2.76],A:[.10,.015,-.05],B:[-.03,.025,-.21],D:[0,.01,.015],w:.21,ph:-2.4,s:.46}, P:{ homes:[-.16,.74,1.5,.046], reviews:[.56,.62,1.5,.044] } };
export const kindOf=(W,H)=>W>=H?(H<500?'low':'wide'):W>=600?'tablet':'phone';
