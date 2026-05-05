# UniFind Admin Portal

A web-based admin portal for managing lost and found items, users, and system analytics.

## Features

- Dashboard with overview statistics
- Item management (add, edit, delete, filter)
- User management
- Reporting and analytics
- System settings (category management)
- Responsive design for all screen sizes

## Technology Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Firebase Cloud Firestore
- Authentication: Firebase Authentication
- Hosting: Firebase Hosting (or any static hosting service)

## Setup Instructions

### Prerequisites

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Enable Cloud Firestore and Authentication (Email/Password)
3. Obtain your Firebase configuration credentials

### Installation

1. Clone or download this repository
2. Replace the Firebase configuration in `app.js` and `login.html` with your own credentials:

```javascript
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
```

3. Set up Firebase rules for your database service:

```json
{
  "rules": {
    "users": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "items": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "categories": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

4. Enable Email/Password sign-in method in Firebase Authentication

### Running the Application

1. Serve the files using any web server or static hosting service
2. Navigate to `login.html` to access the admin portal
3. Log in with your admin credentials

### Firebase Data Structure

The application expects the following data structure in Firebase Cloud Firestore:

```json
{
  "items": {
    "item_id_1": {
      "itemName": "iPhone 12",
      "category": "Electronics",
      "status": "Lost",
      "dateTime": "2023-05-15T10:30:00",
      "description": "Black iPhone 12 with cracked screen",
      "imageRes": "https://example.com/image.jpg",
      "userId": "user_id_1",
      "createdAt": "2023-05-15T10:30:00Z",
      "updatedAt": "2023-05-15T10:30:00Z"
    }
  },
  "users": {
    "user_id_1": {
      "email": "admin@example.com",
      "name": "Admin User",
      "role": "admin",
      "createdAt": "2023-05-15T10:30:00Z",
      "lastLogin": "2023-05-15T10:30:00Z",
      "isActive": true
    }
  },
  "categories": {
    "category_id_1": {
      "name": "Electronics",
      "createdAt": "2023-05-15T10:30:00Z"
    }
  }
}
```

## Usage

1. Log in to the admin portal using the login page
2. Navigate through different sections using the sidebar menu
3. Manage items, users, and system settings as needed
4. View reports and analytics on the dashboard

## Customization

You can customize the following aspects:

- Color scheme uses purple (#6A0DAD) and blue (#1976D2) gradients
- Modify colors by changing the CSS gradient values in `styles.css`
- Add new features by extending the JavaScript functionality in `app.js`
- Modify the data structure to fit your specific requirements

## Security Considerations

- Always use HTTPS in production
- Implement proper role-based access control
- Regularly review and update Firebase security rules
- Use strong passwords and enable two-factor authentication

## Support

For issues and feature requests, please create an issue in this repository.
