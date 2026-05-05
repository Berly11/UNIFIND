// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBTOBcgaYairpy_niX9ks2utHPsvf367Sk",
    authDomain: "unfind-52652.firebaseapp.com",
    databaseURL: "https://unfind-52652-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "unfind-52652",
    storageBucket: "unfind-52652.firebasestorage.app",
    messagingSenderId: "646982992855",
    appId: "1:646982992855:web:d539ade57046d843940192",
    measurementId: "G-07EREMYFJS"
};

// Reuse the existing Firebase app if the page reloads scripts during development.
const firebaseApp = firebase.apps.length
    ? firebase.app()
    : firebase.initializeApp(firebaseConfig);

const db = firebaseApp.firestore();

function buildSampleData() {
    const now = firebase.firestore.FieldValue.serverTimestamp();

    return {
        categories: {
            electronics: {
                name: "Electronics",
                createdAt: now
            },
            clothing: {
                name: "Clothing",
                createdAt: now
            },
            accessories: {
                name: "Accessories",
                createdAt: now
            },
            documents: {
                name: "Documents",
                createdAt: now
            },
            other: {
                name: "Other",
                createdAt: now
            }
        },
        foundItems: {
            item_1: {
                itemName: "iPhone 12 Pro",
                category: "Electronics",
                status: "Found",
                dateTime: new Date().toISOString(),
                description: "Black iPhone 12 Pro with cracked screen",
                imageRes: "",
                userId: "sample-public-user",
                createdAt: now,
                updatedAt: now
            },
            item_2: {
                itemName: "Samsung Watch",
                category: "Electronics",
                status: "Found",
                dateTime: new Date().toISOString(),
                description: "Silver Samsung Watch Series 5",
                imageRes: "",
                userId: "sample-public-user",
                createdAt: now,
                updatedAt: now
            }
        },
        lostItems: {
            item_3: {
                itemName: "Leather Wallet",
                category: "Accessories",
                status: "Lost",
                dateTime: new Date().toISOString(),
                description: "Brown leather wallet with ID card",
                imageRes: "",
                userId: "sample-public-user",
                createdAt: now,
                updatedAt: now
            }
        },
        claimedItems: {
            item_4: {
                itemName: "MacBook Pro",
                category: "Electronics",
                status: "Claimed",
                dateTime: new Date().toISOString(),
                description: "13-inch MacBook Pro with scratch on screen",
                imageRes: "",
                userId: "sample-public-user",
                originalType: "found",
                createdAt: now,
                updatedAt: now
            }
        }
    };
}

function initializeDatabase() {
    const sampleData = buildSampleData();

    return Promise.all([
        db.collection("categories").limit(1).get(),
        db.collection("reports").doc("found").collection("items").limit(1).get(),
        db.collection("reports").doc("lost").collection("items").limit(1).get(),
        db.collection("claimed").limit(1).get()
    ]).then(([categoriesSnapshot, foundSnapshot, lostSnapshot, claimedSnapshot]) => {
        if (
            !categoriesSnapshot.empty ||
            !foundSnapshot.empty ||
            !lostSnapshot.empty ||
            !claimedSnapshot.empty
        ) {
            return {
                skipped: true,
                message: "Firestore already contains UniFind data."
            };
        }

        const batch = db.batch();

        Object.entries(sampleData.categories).forEach(([id, value]) => {
            batch.set(db.collection("categories").doc(id), value);
        });

        Object.entries(sampleData.foundItems).forEach(([id, value]) => {
            batch.set(db.collection("reports").doc("found").collection("items").doc(id), value);
        });

        Object.entries(sampleData.lostItems).forEach(([id, value]) => {
            batch.set(db.collection("reports").doc("lost").collection("items").doc(id), value);
        });

        Object.entries(sampleData.claimedItems).forEach(([id, value]) => {
            batch.set(db.collection("claimed").doc(id), value);
        });

        return batch.commit().then(() => ({
            skipped: false,
            message: "Firestore initialized with sample categories and reports."
        }));
    }).catch(error => {
        console.error("Error initializing Firestore:", error);
        throw error;
    });
}
