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
      stock: Number.isFinite(Number(product.stock)) ? Number(product.stock) : 5,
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

  async decrementStock(items = []) {
    if (!Array.isArray(items) || items.length === 0) return;

    if (isCloudReady && firestoreDb) {
      for (const item of items) {
        if (!item.id || String(item.id).startsWith("bundle_")) continue;
        const ref = firestoreDb.collection("starter_kits").doc(item.id);
        await firestoreDb.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists) return;
          const currentStock = Number(snap.data().stock ?? 5);
          const nextStock = Math.max(0, currentStock - Number(item.qty || 1));
          tx.update(ref, { stock: nextStock });
        });
      }
      return;
    }

    const products = readLocal(LOCAL_PRODUCTS_KEY).map((p) => {
      const ordered = items.find((i) => i.id === p.id);
      if (!ordered) return p;
      const currentStock = Number(p.stock ?? 5);
      return { ...p, stock: Math.max(0, currentStock - Number(ordered.qty || 1)) };
    });
    writeLocal(LOCAL_PRODUCTS_KEY, products);
  },

  async createOrder(order) {
    const payload = {
      ...order,
      status: order.status || "pending",
      deliveryStatus: order.deliveryStatus || "Pending",
      createdAtMs: Date.now(),
      createdAt: isCloudReady && window.firebase
        ? firebase.firestore.FieldValue.serverTimestamp()
        : new Date().toISOString()
    };

    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("orders").add(payload);
    } else {
      const orders = readLocal(LOCAL_ORDERS_KEY);
      orders.unshift({ id: "ord_" + Date.now(), ...payload });
      writeLocal(LOCAL_ORDERS_KEY, orders);
    }

    await this.decrementStock(order.items || []);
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

  async updateOrder(id, updatedFields) {
    const payload = {
      ...updatedFields,
      updatedAtMs: Date.now()
    };

    if (isCloudReady && firestoreDb) {
      await firestoreDb.collection("orders").doc(id).update(payload);
      return;
    }

    const orders = readLocal(LOCAL_ORDERS_KEY).map((o) =>
      o.id === id ? { ...o, ...payload } : o
    );
    writeLocal(LOCAL_ORDERS_KEY, orders);
  },

  async completeOrder(id) {
    await this.updateOrder(id, {
      status: "completed",
      deliveryStatus: "Done"
    });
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
