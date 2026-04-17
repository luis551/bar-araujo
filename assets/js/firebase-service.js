(function (firebaseSettings) {
  let firebaseApp = null;
  let firestoreDb = null;
  let firestoreSdk = null;
  let sdkPromise = null;

  function hasRuntimeConfig() {
    return Boolean(
      firebaseSettings &&
      firebaseSettings.enabled &&
      firebaseSettings.firebaseConfig &&
      firebaseSettings.firebaseConfig.apiKey &&
      firebaseSettings.firebaseConfig.projectId &&
      firebaseSettings.firestore &&
      firebaseSettings.firestore.collection &&
      firebaseSettings.firestore.documentId
    );
  }

  function isEnabled() {
    return hasRuntimeConfig();
  }

  function loadSdk() {
    if (!sdkPromise) {
      sdkPromise = Promise.all([
        import("https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js"),
      ]).then(function (modules) {
        return {
          firebaseAppSdk: modules[0],
          firestoreSdk: modules[1],
        };
      });
    }

    return sdkPromise;
  }

  async function initialize() {
    const databaseId = firebaseSettings && firebaseSettings.firestore
      ? firebaseSettings.firestore.databaseId
      : "";

    if (!isEnabled()) {
      return false;
    }

    if (firestoreDb) {
      return true;
    }

    const sdk = await loadSdk();
    firestoreSdk = sdk.firestoreSdk;

    if (sdk.firebaseAppSdk.getApps().length) {
      firebaseApp = sdk.firebaseAppSdk.getApp();
    } else {
      firebaseApp = sdk.firebaseAppSdk.initializeApp(firebaseSettings.firebaseConfig);
    }

    firestoreDb = databaseId
      ? firestoreSdk.getFirestore(firebaseApp, databaseId)
      : firestoreSdk.getFirestore(firebaseApp);

    return true;
  }

  async function getDocRef() {
    if (!(await initialize())) {
      return null;
    }

    return firestoreSdk.doc(
      firestoreDb,
      firebaseSettings.firestore.collection,
      firebaseSettings.firestore.documentId
    );
  }

  async function loadState() {
    const docRef = await getDocRef();

    if (!docRef) {
      return null;
    }

    const snapshot = await firestoreSdk.getDoc(docRef);
    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data() || {};
    return data.state || null;
  }

  async function saveState(state) {
    const docRef = await getDocRef();

    if (!docRef) {
      return false;
    }

    await firestoreSdk.setDoc(
      docRef,
      {
        state: state,
        syncedAt: firestoreSdk.serverTimestamp(),
      },
      { merge: true }
    );

    return true;
  }

  window.BarAraujoFirebaseService = {
    initialize: initialize,
    isEnabled: isEnabled,
    loadState: loadState,
    saveState: saveState,
  };
})(window.BarAraujoFirebaseConfig);
