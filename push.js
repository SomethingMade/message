const { onValueCreated } = require('firebase-functions/v2/database');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { getMessaging } = require('firebase-admin/messaging');
if (!getApps().length) initializeApp();

const read = async path => (await getDatabase().ref(path).get()).val();

// Data-only: sw.js draws the notification, and no message text leaves the database.
async function push(uid, sender, data) {
  if (await read(`blocks/${uid}/${sender}`) === true) return;
  const rows = Object.entries(await read(`haba_fcm_tokens/${uid}`) || {})
    .filter(([, v]) => v && v.token && v.enabled !== false);
  if (!rows.length) return;
  const res = await getMessaging().sendEachForMulticast({
    tokens: rows.map(([, v]) => v.token),
    data,
    webpush: { headers: { Urgency: 'high', TTL: '86400' } }
  });
  await Promise.all(res.responses.map((r, i) =>
    r.error?.code === 'messaging/registration-token-not-registered'
      ? getDatabase().ref(`haba_fcm_tokens/${uid}/${rows[i][0]}`).remove()
      : null));
}

exports.notifyDm = onValueCreated('/haba_dm_threads/{tid}/messages/{key}', async event => {
  const sender = event.data.val()?.senderUid;
  const ids = event.params.tid.split('_');
  if (!ids.includes(sender)) return;
  const to = ids.find(id => id !== sender);
  if (!to || to === 'goza-ai-assistant') return;
  const until = await read(`haba_user_chats/${to}/${sender}/mutedUntil`);
  if (until === -1 || until > Date.now()) return;
  await push(to, sender, { uid: sender });
});

exports.notifyGroup = onValueCreated('/haba_group_messages/{gid}/{key}', async event => {
  const sender = event.data.val()?.authorUid, gid = event.params.gid;
  const members = await read(`haba_group_members/${gid}`) || {};
  if (!members[sender]) return;
  await Promise.all(Object.keys(members)
    .filter(uid => uid !== sender)
    .map(uid => push(uid, sender, { groupId: gid })));
});
