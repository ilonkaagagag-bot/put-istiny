import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
export function message(kind, now = new Date()) {
  const date = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const source = html.match(/window\.EXISTING_VERSES = (\[[\s\S]*?\n\]);/);
  if (!source) throw new Error('Verse list missing');
  const verses = vm.runInNewContext(source[1], {}, {timeout:1000}).filter(v => v.tradition === 'all');
  if (!verses.length) throw new Error('No verses available');
  const day = Math.floor(Date.parse(date+'T00:00:00Z') / 86400000);
  const verse = verses[day % verses.length];
  if (!['verse','lesson'].includes(kind)) throw new Error('Unknown notification kind');
  const hash = createHash('sha256').update(date+':'+kind).digest('hex');
  const id = hash.slice(0,8)+'-'+hash.slice(8,12)+'-4'+hash.slice(13,16)+'-a'+hash.slice(17,20)+'-'+hash.slice(20,32);
  return {app_id:process.env.ONESIGNAL_APP_ID, included_segments: ['Total Subscriptions'],target_channel:'push',
    headings:{en:kind==='verse'?verse.ref:'Путь Истины',ru:kind==='verse'?verse.ref:'Путь Истины'},
    contents:{en:kind==='verse'?verse.text:'Несколько спокойных минут для души. Продолжим урок?',ru:kind==='verse'?verse.text:'Несколько спокойных минут для души. Продолжим урок?'},
    url:'https://put-istiny.ru/',ttl:3600,idempotency_key:id};
}
if (process.argv[1] && import.meta.url === new URL('file://'+process.argv[1]).href) {
  const kind=process.argv[2];
  const payload=message(kind);
  if (!process.env.ONESIGNAL_APP_ID || !process.env.ONESIGNAL_REST_API_KEY) throw new Error('Configure OneSignal secrets first');
  const response=await fetch('https://api.onesignal.com/notifications?c=push',{
    method:'POST',headers:{Authorization:'Key '+process.env.ONESIGNAL_REST_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)});
  const result=await response.json();
  if (!response.ok || !result.id) throw new Error('Push delivery request failed: HTTP '+response.status);
  console.log('Notification accepted by provider:',result.id);
}
