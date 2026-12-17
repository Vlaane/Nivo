// Private Nivo mailer. Keep the personalized copy private.
const NIVO_KEY = "__NIVO_KEY__";

function doPost(e) {
  const reply = (value) => ContentService.createTextOutput(value);
  try {
    const {payload, signature} = JSON.parse(e.postData.contents);
    if (typeof payload !== "string" || payload.length > 1024 ||
        typeof signature !== "string" || NIVO_KEY.length !== 64) return reply("denied");
    const expected = Utilities.base64Encode(
      Utilities.computeHmacSha256Signature(payload, NIVO_KEY, Utilities.Charset.UTF_8)
    );
    let diff = signature.length ^ expected.length;
    for (let i = 0; i < expected.length; i++) {
      diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
    }
    if (diff !== 0) return reply("denied");
    const {email, code, ts, expires, nonce} = JSON.parse(payload);
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(ts) || Math.abs(now - ts) > 90 ||
        !Number.isInteger(expires) || expires <= now || expires > ts + 72 * 3600 ||
        !/^[a-f0-9]{32}$/.test(nonce) || !/^[0-9]{6}$/.test(code) ||
        !/^[^\s,;<>@]+@[^\s,;<>@]+$/.test(email)) return reply("denied");
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(3000)) return reply("busy");
    try {
      const props = PropertiesService.getScriptProperties();
      const state = JSON.parse(props.getProperty("nivo") || "null") || {expires, sent: []};
      if (state.expires !== expires || now >= state.expires) return reply("expired");
      state.sent = state.sent.filter(item => item.time > now - 86400);
      if (state.sent.length >= 10 || state.sent.some(item => item.id === nonce)) {
        return reply("limit");
      }
      state.sent.push({time: now, id: nonce});
      props.setProperty("nivo", JSON.stringify(state));
    } finally {
      lock.releaseLock();
    }
    MailApp.sendEmail({
      to: email, name: "Nivo", subject: "Подтвердите адрес для Nivo",
      body: "Код подтверждения Nivo — " + code + ". Он действует 10 минут.\n" +
            "Если вы не запрашивали код, проигнорируйте письмо."
    });
    return reply("sent");
  } catch (error) {
    return reply("error");
  }
}
