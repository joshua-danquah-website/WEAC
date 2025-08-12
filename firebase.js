// Lightweight Firebase initialization and helpers for the WAEC app
// Uses compat SDK for simplicity in a single-file app

(function () {
  const cfg = (window && window.FIREBASE_CONFIG) || {};
  const missing = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
  ].filter((k) => !cfg[k]);

  if (missing.length > 0) {
    console.warn('[Firebase] Missing config keys:', missing.join(', '));
    window.firebaseBackend = null;
    return;
  }

  try {
    const app = firebase.initializeApp(cfg);
    const db = firebase.firestore(app);
    const auth = firebase.auth(app);
    const storage = firebase.storage(app);

    async function saveUploadedFileMetadata(subject, year, fileName, blobUrl, storagePath, uploaderUid) {
      const doc = {
        subject,
        year: String(year),
        fileName,
        downloadUrl: blobUrl,
        storagePath: storagePath || null,
        uploaderUid: uploaderUid || null,
        createdAt: new Date().toISOString(),
      };
      await db.collection('uploadedFiles').add(doc);
      return doc;
    }

    async function listUploadedFiles(limitCount = 100) {
      const snap = await db
        .collection('uploadedFiles')
        .orderBy('createdAt', 'desc')
        .limit(limitCount)
        .get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    async function uploadFileToStorage(file, subject, year) {
      const safeName = `${Date.now()}_${subject.replace(/[^a-z0-9_-]+/gi, '_')}_${year}_${file.name}`;
      const ref = storage.ref().child(`past-questions/${safeName}`);
      await ref.put(file);
      const url = await ref.getDownloadURL();
      return { fileName: file.name, downloadUrl: url, storagePath: ref.fullPath };
    }

    // Auth helpers
    async function signUpWithEmail(email, password) {
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      return cred.user;
    }

    async function signInWithEmail(email, password) {
      const cred = await auth.signInWithEmailAndPassword(email, password);
      return cred.user;
    }

    function onAuthChanged(callback) {
      return auth.onAuthStateChanged(callback);
    }

    async function signOut() {
      await auth.signOut();
    }

    async function sendPasswordResetEmail(email) {
      await auth.sendPasswordResetEmail(email);
    }

    async function deleteFileFromStorage(storagePath) {
      if (!storagePath) return;
      const ref = storage.ref().child(storagePath);
      await ref.delete();
    }

    async function getUserClaims(user) {
      if (!user) return {};
      const token = await user.getIdTokenResult(true);
      return token.claims || {};
    }

    window.firebaseBackend = {
      app,
      db,
      auth,
      storage,
      saveUploadedFileMetadata,
      listUploadedFiles,
      uploadFileToStorage,
      signUpWithEmail,
      signInWithEmail,
      onAuthChanged,
      signOut,
      sendPasswordResetEmail,
      deleteFileFromStorage,
      getUserClaims,
    };
    console.info('[Firebase] Initialized');
  } catch (err) {
    console.error('[Firebase] Initialization error:', err);
    window.firebaseBackend = null;
  }
})();

