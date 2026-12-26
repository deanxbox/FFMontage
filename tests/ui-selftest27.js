// Тест 27: названия звуковых потоков на дорожках; запуск с пустым проектом, «Открыть прошлый проект»,
// копия несохранённого проекта, запуск с прошлым проектом (restoreSession). Обычный запуск — перезагрузка без ffm.session.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const S = JSON.parse(sessionStorage.getItem('t27') || '{"stage":0,"log":[],"errors":[]}');
  const { log, errors } = S;
  const ok = (cond, msg) => { log.push(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) errors.push(msg); };
  const start = async () => {
    S.stage++; sessionStorage.setItem('t27', JSON.stringify(S));
    sessionStorage.removeItem('ffm.session'); location.reload();
    await new Promise(() => {});
  };
  const until = async (fn) => { for (let i = 0; i < 100; i++) { if (await fn()) return true; await sleep(100); } return false; };
  const saved = async () => { const r = await window.api.autosaveRead(); return r ? JSON.parse(JSON.parse(r).data).project : null; };
  try {
    await until(() => window.__ffm && document.body.classList.contains('ready'));
    const { store, timeline, importPaths } = window.__ffm;
    const info = await window.api.info();
    const dir = [info.cacheDir, 'tmp', 'engine-test', ''].join(info.sep);
    const names = () => [...document.querySelectorAll('.tl-row.audio .th-name')].map((x) => x.textContent);
    const last = document.querySelector('#menu-last');
    const empty = () => !store.project.videoClips.length && !Object.keys(store.project.media).length;
    if (S.stage === 0) {
      ok(empty() && last.hidden, 'первый запуск: пусто, прошлого проекта нет');
      const [e] = await importPaths([dir + 'e_2audio.mp4']);
      timeline.addMedia(e); await sleep(200);
      ok(names().includes('Микрофон') && names().some((n) => /^Аудио \d/.test(n)), `имена дорожек: ${names().join(', ')}`);
      ok(await until(async () => ((await saved()) || { videoClips: [] }).videoClips.length === 1), 'проект в автосохранении');
      await start();
    } else if (S.stage === 1) {
      ok(empty() && !last.hidden, 'обычный запуск: пустой проект, в меню — «Открыть прошлый проект»');
      store.emit('project'); await sleep(1800);
      ok((await saved()).videoClips.length === 1, 'пустой проект не затёр автосохранение');
      last.click();
      ok(await until(() => store.project.videoClips.length === 1 && last.hidden), 'прошлый проект открыт из меню');
      ok(names().includes('Микрофон'), 'имена дорожек — и в открытом проекте');
      await start();
    } else if (S.stage === 2) {
      ok(empty(), 'снова пустой проект');
      await importPaths([dir + 'b_h264_1080p30.mp4']);
      ok(await until(async () => !(await saved()).videoClips.length), 'новый проект занял автосохранение');
      const m = [...document.querySelectorAll('.toast')].map((x) => x.textContent.match(/копия: (.+\.ffproj)/)).find(Boolean);
      const copy = m && await window.__TAURI_INTERNALS__.invoke('project_read', { path: m[1] });
      ok(copy && JSON.parse(copy.text).project.videoClips.length === 1, `копия несохранённого проекта: ${m && m[1]}`);
      await window.__TAURI_INTERNALS__.invoke('settings_set', { patch: { restoreSession: true } });
      await start();
    } else {
      ok(Object.keys(store.project.media).length === 1 && last.hidden, 'restoreSession: открыт прошлый проект');
      window.__ffm.openSettings('general'); await sleep(200);
      ok(document.querySelector('#set-restore').checked === false, 'галочка «пустой проект» снята');
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  return { log, errors };
})();
