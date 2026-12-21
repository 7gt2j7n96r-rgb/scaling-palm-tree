import { spawn } from 'node:child_process'
const addr = 'http://127.0.0.1:' + Number(process.env.PORT || 4173) + '/'
for (let i = 0; i < 25; i++) {
  try {
    if (
      (await (await fetch(addr + 'api/health', { signal: AbortSignal.timeout(400) })).json()).app ===
      'PageKit'
    ) {
      spawn('rundll32.exe', ['url.dll,FileProtocolHandler', addr], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref()
      break
    }
  } catch {}
  await new Promise((done) => setTimeout(done, 200))
}
