const firebaseConfig = {
  apiKey: "AIzaSyChGpKX4Vbtgzi2RYkNUtGS1myxEJPv-80",
  authDomain: "content-a224a.firebaseapp.com",
  databaseURL: "https://content-a224a-default-rtdb.firebaseio.com",
  projectId: "content-a224a",
  storageBucket: "content-a224a.firebasestorage.app",
  messagingSenderId: "92270400461",
  appId: "1:92270400461:web:c509d001b51baffe53aa84",
  measurementId: "G-JD6M4QCTZN"
};

const LOCAL_PRODUCTS_KEY = "CREATOR_GEAR_CLOUD_PRODUCTS_V1";
const LOCAL_ORDERS_KEY = "CREATOR_GEAR_CLOUD_ORDERS_V1";
const syncChannel = new BroadcastChannel("creator_gear_db_sync");

let firestoreDb = null;
let isCloudReady = false;

try {
  const hasRealConfig =
    firebaseConfig &&
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith("YOUR_");

  if (hasRealConfig && window.firebase) {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    firestoreDb = firebase.firestore();
    isCloudReady = true;
  }
} catch (err) {
  console.warn("Firebase init fallback to local:", err);
  isCloudReady = false;
}

function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function writeLocal(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  syncChannel.postMessage({ key });
}

function compressImageFile(file, maxWidth = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const StoreDB = {
  isCloud() {
    return isCloudReady;
  },

  compressImageFile,

  subscribeProducts(callback, onlyActive = false) {
    if (isCloudReady && firestoreDb) {
      let query = firestoreDb.collection("starter_kits");
      if (onlyActive) {
        query = query.where("active", "==", true);
      }
      return query.onSnapshot(
        (snapshot) => {
          const items = [];
          snapshot.forEach((doc) => {
            items.push({ id: doc.id, ...doc.data() });
          });
          items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          callback(items, null);
        },
        (error) => {
          console.error("Firestore products error:", error);
          callback(readLocal(LOCAL_PRODUCTS_KEY), error);
        }
      );
    }

    const emitLocal = () => {
      let items = readLocal(LOCAL_PRODUCTS_KEY);
      if (onlyActive) items = items.filter((p) => p.active !== false);
      callback(items, null);
    };
    emitLocal();
    const onMsg = (e) => {
      if (e.data && e.data.key === LOCAL_PRODUCTS_KEY) emitLocal();
    };
    const onStorage = (e) => {
      if (e.key === LOCAL_PRODUCTS_KEY) emitLocal();
    };
    syncChannel.addEventListener("message", onMsg);
    window.addEventListener("storage", onStorage);
    return () => {
      syncChannel.removeEventListener("message", onMsg);
      window.removeEventListener("storage", onStorage);
    };
  },

  async addProduct(product) {
    const payload = {
      ...product,
      active: product.active !== false,
      createdAtMs: Date.now(),
      createdAt: isCloudReady && window.firebase
        ? firebase.firestore.FieldValue.serverTimestamp()
        : new Date().toISOString()
    };

    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("starter_kits").add(payload);
      return;
    }

    const items = readLocal(LOCAL_PRODUCTS_KEY);
    items.unshift({ id: "kit_" + Date.now(), ...payload });
    writeLocal(LOCAL_PRODUCTS_KEY, items);
  },

  async updateProduct(id, updatedFields) {
    const payload = {
      ...updatedFields,
      updatedAtMs: Date.now()
    };

    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("starter_kits").doc(id).update(payload);
      return;
    }

    const items = readLocal(LOCAL_PRODUCTS_KEY).map((p) =>
      p.id === id ? { ...p, ...payload } : p
    );
    writeLocal(LOCAL_PRODUCTS_KEY, items);
  },

  async toggleProductActive(id, currentActive) {
    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("starter_kits").doc(id).update({
        active: !currentActive
      });
      return;
    }

    const items = readLocal(LOCAL_PRODUCTS_KEY).map((p) =>
      p.id === id ? { ...p, active: !currentActive } : p
    );
    writeLocal(LOCAL_PRODUCTS_KEY, items);
  },

  async deleteProduct(id) {
    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("starter_kits").doc(id).delete();
      return;
    }

    const items = readLocal(LOCAL_PRODUCTS_KEY).filter((p) => p.id !== id);
    writeLocal(LOCAL_PRODUCTS_KEY, items);
  },

  async createOrder(order) {
    const payload = {
      ...order,
      status: "pending",
      createdAtMs: Date.now(),
      createdAt: isCloudReady && window.firebase
        ? firebase.firestore.FieldValue.serverTimestamp()
        : new Date().toISOString()
    };

    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("orders").add(payload);
      return;
    }

    const orders = readLocal(LOCAL_ORDERS_KEY);
    orders.unshift({ id: "ord_" + Date.now(), ...payload });
    writeLocal(LOCAL_ORDERS_KEY, orders);
  },

  subscribeOrders(callback) {
    if (isCloudReady && firestoreDb) {
      return firestoreDb
        .collection("orders")
        .onSnapshot(
          (snapshot) => {
            const orders = [];
            snapshot.forEach((doc) => {
              orders.push({ id: doc.id, ...doc.data() });
            });
            orders.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
            callback(orders, null);
          },
          (error) => {
            console.error("Firestore orders error:", error);
            callback(readLocal(LOCAL_ORDERS_KEY), error);
          }
        );
    }

    const emitLocal = () => callback(readLocal(LOCAL_ORDERS_KEY), null);
    emitLocal();
    const onMsg = (e) => {
      if (e.data && e.data.key === LOCAL_ORDERS_KEY) emitLocal();
    };
    const onStorage = (e) => {
      if (e.key === LOCAL_ORDERS_KEY) emitLocal();
    };
    syncChannel.addEventListener("message", onMsg);
    window.addEventListener("storage", onStorage);
    return () => {
      syncChannel.removeEventListener("message", onMsg);
      window.removeEventListener("storage", onStorage);
    };
  },

  async completeOrder(id) {
    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("orders").doc(id).update({
        status: "completed"
      });
      return;
    }

    const orders = readLocal(LOCAL_ORDERS_KEY).map((o) =>
      o.id === id ? { ...o, status: "completed" } : o
    );
    writeLocal(LOCAL_ORDERS_KEY, orders);
  },

  async deleteOrder(id) {
    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("orders").doc(id).delete();
      return;
    }

    const orders = readLocal(LOCAL_ORDERS_KEY).filter((o) => o.id !== id);
    writeLocal(LOCAL_ORDERS_KEY, orders);
  }
};

window.StoreDB = StoreDB;
