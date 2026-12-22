const admin = require('firebase-admin');
const { onValueWritten } = require('firebase-functions/v2/database');
const { setGlobalOptions } = require('firebase-functions/v2');

admin.initializeApp();
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });
const db = admin.database();
const messaging = admin.messaging();
const TOKEN_ROOT = 'haba_fcm_tokens';
const AI_UID = 'goza-ai-assistant';

// Push payloads never contain message text, sender names, or group names.
const genericPush = (route = {}) => ({
  data: {
    title: 'Haba Messenger',
    body: 'You have a new message',
    ...route
  },
  webpush: { headers: { TTL: '86400' } }
});

async function sendToUser(uid, route) {
  const snap = await db.ref(`${TOKEN_ROOT}/${uid}`).get();
  const registrations = snap.val() || {};
  const entries = Object.entries(registrations).filter(([, record]) => record && record.enabled !== false && typeof record.token === 'string' && record.token);
  for (let start = 0; start < entries.length; start += 500) {
    const batch = entries.slice(start, start + 500);
    const result = await messaging.sendEachForMulticast({
      ...genericPush(route),
      tokens: batch.map(([, record]) => record.token)
    });
    const cleanup = {};
    let retryError = null;
    result.responses.forEach((response, index) => {
      const code = response.error && response.error.code;
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
        cleanup[`${TOKEN_ROOT}/${uid}/${batch[index][0]}`] = null;
      } else if (!response.success) retryError = response.error || new Error('FCM send failed');
    });
    if (Object.keys(cleanup).length) await db.ref().update(cleanup);
    if (retryError) throw retryError;
  }
}

exports.notifyDirectMessage = onValueWritten(
  { ref: '/haba_user_chats/{recipientUid}/{peerUid}', region: 'us-central1', retry: true },
  async event => {
    const before = event.data.before.val() || {};
    const after = event.data.after.val() || {};
    const { recipientUid, peerUid } = event.params;
    if (!after.lastMessageId || after.lastMessageId === before.lastMessageId) return;
    // On the sender's own chat-list row senderUid equals recipientUid; notify only the other account.
    if (after.senderUid !== peerUid || recipientUid === peerUid || peerUid === AI_UID) return;
    const mutedUntil = Number(after.mutedUntil) || 0;
    if (mutedUntil === -1 || mutedUntil > Date.now()) return;
    await sendToUser(recipientUid, { uid: peerUid });
  }
);

exports.notifyGroupMessage = onValueWritten(
  { ref: '/haba_groups/{groupId}', region: 'us-central1', retry: true },
  async event => {
    const before = event.data.before.val() || {};
    const after = event.data.after.val() || {};
    if (!after.lastMessageId || after.lastMessageId === before.lastMessageId || !after.lastBy) return;
    const membersSnap = await db.ref(`haba_group_members/${event.params.groupId}`).get();
    const memberIds = Object.keys(membersSnap.val() || {}).filter(uid => uid && uid !== after.lastBy);
    await Promise.all(memberIds.map(uid => sendToUser(uid, { groupId: event.params.groupId })));
  }
);
