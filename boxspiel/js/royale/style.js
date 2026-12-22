// Anzeigen im Battle Royale: Papier, Tusche und harte Schatten wie im übrigen Spiel.
export const STYLE = `
#royaleHud{--m:clamp(178px,22vmin,208px);--edge:16px;position:absolute;inset:0;pointer-events:none;font-family:Fredoka,sans-serif;color:var(--ink)}
#royaleHud[hidden],#royaleHud [hidden]{display:none}
.rCard{background:var(--paper);border:3px solid var(--ink);border-radius:18px;box-shadow:0 5px var(--ink)}
#rSide{position:absolute;right:var(--edge);top:var(--edge);width:var(--m);display:grid;gap:11px}
#rMap{position:relative;padding:5px;aspect-ratio:1}
#rMap canvas{display:block;width:100%;height:100%;border-radius:11px;box-shadow:0 0 0 2.5px var(--ink)}
#rMap kbd{position:absolute;left:-9px;bottom:-9px;font-size:13px}
#rZone{position:relative;padding:5px 11px 11px;line-height:1.12;overflow:hidden}
#rZone p{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0;font-size:14px;font-weight:600;white-space:nowrap}
#rZone p b{font:400 21px/1.1 Titan,sans-serif;font-variant-numeric:tabular-nums}
#rZone p+p{font-size:13px} #rZone p+p b{font-size:15px}
#rZone i{position:absolute;inset:auto 0 0;height:6px;background:#9364dc;transform-origin:left}
#rZone.moving{background:#e2ccff}
#rZone.hot{background:#ff5267;color:#fff} #rZone.hot i{background:#ffd45e}
#rBig{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(86dvh - 74px,92vw);padding:0 12px 12px;border-width:4px;border-radius:26px;box-shadow:0 8px var(--ink);z-index:3}
#rBig header{display:flex;align-items:center;justify-content:space-between;padding:9px 5px 8px}
#rBig h3{margin:0;font:400 clamp(20px,3.4vmin,30px)/1.1 Titan,sans-serif}
#rBig header span{font-size:15px;font-weight:600} #rBig kbd,#rPrompt kbd{margin-right:5px}
#rBig canvas{display:block;width:100%;aspect-ratio:1;border-radius:15px;box-shadow:0 0 0 3px var(--ink)}
#rShield{position:relative;height:15px;width:min(230px,24vw);margin-top:6px;border:3px solid var(--ink);border-radius:9px;background:#3a2a4d;overflow:hidden}
#rShield i{position:absolute;inset:0;background:linear-gradient(#ffffff55 34%,transparent 34%) #4f9bff;transform-origin:left;transform:scaleX(0)}
#rSlots{position:absolute;bottom:max(20px,env(safe-area-inset-bottom));right:clamp(214px,24vw,262px);display:flex;gap:9px}
#rSlots div{position:relative;width:64px;height:64px;background:color-mix(in srgb,var(--r,#fff6e3) 34%,#fff6e3);border:3px solid var(--ink);border-radius:15px;box-shadow:inset 0 -6px var(--r,#d9cbb0),0 4px var(--ink);transition:transform 120ms cubic-bezier(.23,1,.32,1)}
#rSlots div.empty{background:#fff6e366;box-shadow:0 4px #1b1f3b55;border-color:#1b1f3b99}
#rSlots div.on{transform:translateY(-7px) scale(1.08);outline:3px solid #ffd45e}
#rSlots img{width:100%;height:100%;object-fit:contain;padding:1px 2px 5px}
#rSlots .pouch{--r:#ff84ad} #rSlots .pouch:last-child{--r:#4f9bff} #rSlots .pouch:nth-child(4){margin-left:11px}
#rSlots .pouch.empty{background:#fff6e366} #rSlots .pouch.empty img{opacity:.38;filter:grayscale(1)}
#rSlots .pouch b{position:absolute;right:-5px;bottom:-8px;min-width:25px;padding:0 5px;border:3px solid var(--ink);border-radius:12px;background:#fff6e3;color:var(--ink);font:400 16px/20px Titan,sans-serif;text-align:center} #rSlots .pouch b:empty{display:none}
#rSlots .need{outline:4px solid #ff4060}
#rSip{position:absolute;left:50%;top:calc(60% + 66px);transform:translateX(-50%);padding:5px 20px 14px;font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden} #rSip i{position:absolute;inset:auto 0 0;height:8px;background:#35d0c8;transform-origin:left}
#rSlots kbd{position:absolute;left:-7px;top:-9px;font-size:12px}
#rName{position:absolute;bottom:103px;right:calc(clamp(214px,24vw,262px) + 157px);width:210px;text-align:center;font-weight:700;font-size:16px;color:var(--paper);-webkit-text-stroke:4.5px var(--ink);paint-order:stroke fill}
#rPrompt{position:absolute;left:50%;top:60%;transform:translateX(-50%);display:flex;align-items:center;gap:9px;padding:5px 16px 7px 11px;font-size:18px;font-weight:700;white-space:nowrap}
#rPrompt img{width:46px;height:46px;border-radius:11px;background:color-mix(in srgb,var(--r) 45%,white);border:2.5px solid var(--ink)}
#rPrompt span{display:grid;line-height:1.15} #rPrompt small{font-size:13px;font-weight:600;opacity:.82}
#rWatch{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);padding:8px 18px 10px;font-size:17px;font-weight:600;text-align:center;width:max-content;max-width:92vw}
#rWatch b{font:400 20px Titan,sans-serif}
body.royale #weaponBox{display:none} body.royale #arms{grid-template-columns:repeat(2,minmax(0,1fr));width:clamp(168px,20vw,220px)}
body.royale #feed{top:calc(clamp(178px,22vmin,208px) + 138px)}
body.royale #scores{display:none} body.royale:not(.touch) #timer{left:50%;right:auto;transform:translateX(-50%)}
body.royale:not(.touch) #hintLine{bottom:182px}
@media (max-width:980px){#rSlots{right:16px;bottom:138px;gap:7px}#rSlots div{width:54px;height:54px}#rName{right:149px;bottom:210px;width:176px;font-size:14px}body.royale:not(.touch) #hintLine{bottom:252px}}
@media (max-width:980px){body:not(.touch) #rPrompt{top:51%}body:not(.touch) #rSip{top:calc(51% + 66px)}}
@media (max-height:480px){body:not(.touch) #rSlots{right:206px;bottom:16px;gap:6px}body:not(.touch) #rSlots div{width:44px;height:44px}body:not(.touch) #rName{display:none}}
@media (max-width:600px){body.royale .gauge{width:38vw}}
@media (max-height:560px){#rZone p:nth-of-type(2){display:none}body.royale #feed{top:calc(clamp(178px,22vmin,208px) + 112px)}}
body.touch #royaleHud{--m:128px;--edge:10px} body.touch #rZone{padding:4px 7px 9px} body.touch #rZone p{gap:4px;font-size:11px} body.touch #rZone p b{font-size:13px}
body.touch #rSlots{bottom:auto;right:auto;top:12px;left:12px;flex-wrap:wrap;width:156px;gap:11px 9px} body.touch #rSlots div,body.touch #rPrompt{pointer-events:auto;touch-action:none} body.touch #rSlots .pouch:nth-child(4){margin-left:0} body.touch #rSlots div{width:46px;height:46px} body.touch #rSlots kbd,body.touch #rPrompt kbd,body.touch #rMap kbd,body.touch #rName{display:none}
@media (prefers-reduced-motion:reduce){#rSlots div{transition:none}}
`;
