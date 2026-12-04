const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./helpers/load-typescript.cjs');

function setup() {
  let authCallback, state, current;
  const auth = { currentUser: null }, listeners = [], events = [];
  const mapper = load(path.resolve(__dirname, '../src/services/authService.ts'), {
    '@react-native-async-storage/async-storage': {}, 'firebase/auth': {}, 'firebase/firestore': {}, './firebase': {},
  }).toCurrentUser;
  const api = load(path.resolve(__dirname, '../src/features/auth/session.ts'), {
    '../../services/authService': { toCurrentUser: mapper, subscribeAuth: callback => { authCallback = callback; return () => {}; } },
    '../../services/firebase': { auth, db: {} },
    'firebase/firestore': { doc: (_db, collection, uid) => ({ collection, uid }), onSnapshot: (ref, options, next, fail) => {
      assert.equal(options.includeMetadataChanges, true);
      listeners.push({ ref, next, fail }); return () => {};
    } },
  });
  // The real timeout is canceled on every fixture cleanup.
  const start = () => api.watchAuthSession(user => { current = user; events.push('masuk'); }, () => { current = null; events.push('keluar'); }, value => { state = value; });
  let stop = start();
  return {
    listeners, events, stop: () => stop(), get state() { return state; }, get current() { return current; }, auth,
    retry() { stop(); stop = start(); authCallback(auth.currentUser); },
    login(uid = 'lab', emailVerified = true) { auth.currentUser = { uid, emailVerified }; authCallback(auth.currentUser); },
    logout() { auth.currentUser = null; authCallback(null); },
    snapshot(data, metadata = {}) { return { exists: () => data !== null, data: () => data, metadata: { fromCache: false, hasPendingWrites: false, ...metadata } }; },
  };
}
const profile = { uid: 'lab', role: 'aslab', name: 'Demo', nimOrCode: 'LAB' };

test('valid server profile enters the role; empty cache cannot remove an authenticated profile', () => {
  const f = setup(); try {
    f.login(); f.listeners[0].next(f.snapshot(null, { fromCache: true }));
    assert.equal(f.state.ready, false); assert.equal(f.current, null);
    f.listeners[0].next(f.snapshot(profile)); assert.equal(f.current.role, 'aslab');
    f.listeners[0].next(f.snapshot(null, { fromCache: true }));
    assert.equal(f.current.role, 'aslab'); assert.equal(f.state.issue, null);
  } finally { f.stop(); }
});
test('temporary profile failure preserves Auth and identity, blocks routes with actionable retry, then recovers', () => {
  const f = setup(); try {
    f.login(); f.listeners[0].next(f.snapshot(profile));
    f.listeners[0].fail({ code: 'unavailable' });
    assert.equal(f.current.role, 'aslab'); assert.equal(f.auth.currentUser.uid, 'lab');
    assert.equal(f.state.issue.kind, 'temporary'); assert.match(f.state.issue.message, /koneksi.*coba lagi/i);
    f.retry(); assert.equal(f.state.ready,false);
    f.listeners[0].next(f.snapshot(profile)); assert.equal(f.state.ready,false,'old listener cannot recover a new attempt');
    f.listeners[1].next(f.snapshot(profile)); assert.equal(f.state.issue, null); assert.equal(f.current.role,'aslab');
  } finally { f.stop(); }
});
test('server confirmation timeout offers retry rather than accepting an absent cached profile', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const f=setup();try {
    f.login();f.listeners[0].next(f.snapshot(null,{fromCache:true}));
    t.mock.timers.tick(12000);
    assert.equal(f.state.issue.kind,'temporary');assert.equal(f.auth.currentUser.uid,'lab');
    f.listeners[0].next(f.snapshot(profile));assert.equal(f.current.role,'aslab');assert.equal(f.state.issue,null);
  } finally {f.stop();}
});
test('authoritative missing profile and denied access are distinct from Auth logout', () => {
  for (const kind of ['missing', 'denied']) {
    const f = setup(); try {
      f.login(); f.listeners[0].next(f.snapshot(profile));
      if (kind === 'missing') f.listeners[0].next(f.snapshot(null));
      else f.listeners[0].fail({ code: 'permission-denied' });
      assert.equal(f.state.issue.kind, kind); assert.equal(f.current, null);
      assert.equal(f.auth.currentUser.uid, 'lab'); assert.ok(f.state.issue.message.length > 50);
    } finally { f.stop(); }
  }
});
test('verification, unsupported role and profile UID mismatch never enter protected role', () => {
  for (const [data, verified, kind] of [[profile, false, 'verification'], [{...profile,role:'asisten'},true,'invalid'], [{...profile,role:'admin'},true,'invalid'], [{...profile,uid:'other'},true,'invalid']]) {
    const f=setup(); try {
      f.login('lab',verified); f.listeners[0].next(f.snapshot(data));
      assert.equal(f.state.issue.kind,kind); assert.equal(f.current,null);
    } finally {f.stop();}
  }
});
test('stale success/error callbacks after account change or disposal cannot clear or restore another account', () => {
  const f=setup(); try {
    f.login(); f.listeners[0].next(f.snapshot(profile));
    f.login('new'); f.listeners[1].next(f.snapshot({...profile,uid:'new'}));
    f.listeners[0].fail({code:'permission-denied'}); f.listeners[0].next(f.snapshot(profile));
    assert.equal(f.current.asisten.id,'new'); assert.equal(f.state.issue,null);
    f.logout(); f.listeners[1].next(f.snapshot({...profile,uid:'new'})); assert.equal(f.current,null);
    assert.equal(f.state.issue,null); assert.equal(f.state.ready,true);
    f.stop(); f.listeners[0].fail({code:'unavailable'}); assert.equal(f.state.issue,null);
  } finally {f.stop();}
});
