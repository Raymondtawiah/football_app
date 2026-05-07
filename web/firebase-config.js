// Firebase configuration for Real Galaxy FC
const firebaseConfig = {
  apiKey: "AIzaSyB4mhsngi9BIh2cyHdBDXWE8XKm0VjKXeA",
  authDomain: "football-21766.firebaseapp.com",
  databaseURL: "https://football-21766-default-rtdb.firebaseio.com",
  projectId: "football-21766",
  storageBucket: "football-21766.firebasestorage.app",
  messagingSenderId: "115905430066",
  appId: "1:115905430066:web:5ece33e07a7b9dc297b22b",
  measurementId: "G-X6EWEE7HRZ"
};

// Initialize Firebase
const app = firebase.initializeApp(firebaseConfig);
const analytics = firebase.analytics();