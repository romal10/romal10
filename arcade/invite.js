/* Shared by Chess and Ludo: the welcome card a friend sees when they open an invite link. They add their name and icon, then join straight into the game. */
(function () {
'use strict';
const css = `
#invitecard{max-width:min(440px,94vw);text-align:center;overflow:auto;max-height:94dvh;padding:18px}
#invitecard .wave{font-size:54px;display:inline-block;animation:invwave 1.6s ease-in-out infinite;transform-origin:70% 70%}@keyframes invwave{10%,30%{transform:rotate(16deg)}20%,40%{transform:rotate(-10deg)}50%,100%{transform:none}}
#invitecard h2{margin:4px 0 2px;font-size:26px}#invitecard p{margin:4px 0 10px;color:var(--soft,#f0d6c0)}
#invitecard .iname{width:100%;font-size:20px;text-align:center;padding:12px 16px;margin:6px 0 10px}
#invitecard .iicons{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:14px}
#invitecard .iicons button{padding:4px 8px;font-size:24px;border-radius:14px;transition:transform .15s}#invitecard .iicons button[aria-pressed=true]{transform:scale(1.18);box-shadow:0 0 0 3px #ffd36e}
#invitecard .ijoin{width:100%;font-size:21px;padding:14px;background:linear-gradient(90deg,#34d17a,#1fa85a)!important;color:#04230f!important;font-weight:800;animation:invpulse 1.4s ease-in-out infinite alternate}@keyframes invpulse{to{box-shadow:0 0 28px #34d17a99}}
#invitecard::backdrop{background:#000c}
#invitecard .ijoin{position:sticky;bottom:0}
@media(orientation:landscape) and (max-height:520px){#invitecard .wave{display:none}#invitecard h2{font-size:20px}#invitecard p{margin:2px 0 6px}#invitecard .iname{font-size:17px;padding:8px 12px;margin:4px 0 6px}#invitecard .iicons{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;margin-bottom:8px}#invitecard .iicons button{flex:none}#invitecard .ijoin{font-size:18px;padding:10px}}
`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

/* opts: { game: 'Ludo Royale', emoji: '🎲', me: { name, avatar }, icons: [...] }  ->  Promise({ name, avatar }) */
function ask(opts) {
  return new Promise(resolve => {
    const d = document.createElement('dialog'); d.id = 'invitecard';
    const wave = Object.assign(document.createElement('div'), { className: 'wave', textContent: '👋' });
    const h = Object.assign(document.createElement('h2'), { textContent: "You're invited!" });
    const p = Object.assign(document.createElement('p'), { textContent: opts.emoji + ' ' + opts.game + ' is waiting for you. Add your name and jump in.' });
    const name = Object.assign(document.createElement('input'), { className: 'iname', maxLength: 16, placeholder: 'Your name', value: opts.me.name || '' }); name.setAttribute('aria-label', 'Your name'); name.autocomplete = 'nickname';
    const box = Object.assign(document.createElement('div'), { className: 'iicons' }); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Choose an icon');
    let avatar = opts.me.avatar; const list = opts.icons.slice(); if (typeof avatar === 'string' && avatar.startsWith('data:') && !list.includes(avatar)) list.unshift(avatar);
    const draw = () => { box.textContent = ''; for (const i of list) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(i === avatar)); if (i.startsWith('data:')) { const m = new Image(); m.src = i; m.alt = 'Your photo'; m.style.cssText = 'width:28px;height:28px;border-radius:50%;vertical-align:middle'; b.appendChild(m); } else b.textContent = i; b.addEventListener('click', () => { avatar = i; draw(); }); box.appendChild(b); } };
    draw();
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'main ijoin', textContent: '▶ Join the game' });
    const finish = () => { const n = name.value.replace(/[\u0000-\u001f‪-‮⁦-⁩]/g, '').trim().slice(0, 16) || 'Friend'; d.close(); d.remove(); resolve({ name: n, avatar }); };
    go.addEventListener('click', finish); name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); finish(); } });
    d.addEventListener('cancel', e => e.preventDefault());
    d.append(wave, h, p, name, box, go); document.body.appendChild(d); d.showModal(); setTimeout(() => { try { name.focus(); name.select(); } catch (e) {} }, 150);
  });
}
window.Invite = { ask };
})();
