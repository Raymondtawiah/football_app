const functions = require('firebase-functions');
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');

admin.initializeApp();
const db = admin.database();

// SMTP Configuration - SET THESE ENVIRONMENT VARIABLES
// In Firebase console: Functions > Settings > Environment variables
// SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_NAME, SMTP_FROM_EMAIL
const smtpConfig = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false, // true for 465, false for 587
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};

// Create reusable transporter
let transporter;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport(smtpConfig);
  return transporter;
}

// Callable: Send login notification email
exports.sendLoginNotification = functions.https.onCall(async (data, context) => {
  // Optionally, check auth if you want to restrict who can call this
  // For now, allow anyone (but should be called by the app after login)

  const { name, email, role, ipAddress, deviceInfo } = data;

  if (!email) {
    throw new functions.https.HttpsError('invalid-argument', 'Email is required');
  }

  const timestamp = new Date().toISOString();
  const subject = 'New Login Detected - Real Galaxy Academy';
  const text = `
Dear ${name},

A new login was detected on your Real Galaxy Academy account.

Login Details:
- Name: ${name}
- Role: ${role}
- Time: ${timestamp}
- IP Address: ${ipAddress}
- Device/Browser: ${deviceInfo}

If this login was not you, please reset your password immediately.

Best regards,
Real Galaxy Academy Security Team
`;

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || 'Real Galaxy Academy'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'noreply@realgalaxyacademy.com'}>`,
      to: email,
      subject: subject,
      text: text,
    });

    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    throw new functions.https.HttpsError('internal', 'Failed to send email');
  }
});

// Callable: Create default owner account
exports.createDefaultOwner = functions.https.onCall(async (data, context) => {
  // This should only be callable by admin or once. In production, restrict via auth.
  // For simplicity, we'll allow but check if owner already exists.

  const DEFAULT_OWNER = {
    name: 'Real Galaxy Academy Owner',
    email: 'owner@realgalaxyacademy.com',
    password: 'Password@123', // Will be hashed by Firebase Auth
    role: 'owner',
    mustChangePassword: true,
  };

  try {
    // Check if owner exists in DB
    const ownerSnapshot = await db.ref('users').orderByChild('role').equalTo('owner').limitToFirst(1).once('value');
    if (ownerSnapshot.exists()) {
      console.log('Owner already exists');
      return { success: true, message: 'Owner already exists' };
    }

    // Check if owner exists in Firebase Auth
    try {
      const existingUser = await admin.auth().getUserByEmail(DEFAULT_OWNER.email);
      if (existingUser) {
        console.log('Owner already exists in Auth');
        // Ensure profile in DB
        await db.ref('users').child(existingUser.uid).set({
          name: DEFAULT_OWNER.name,
          email: DEFAULT_OWNER.email.toLowerCase(),
          role: DEFAULT_OWNER.role,
          must_change_password: DEFAULT_OWNER.mustChangePassword ? 1 : 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        return { success: true, message: 'Owner profile created' };
      }
    } catch (e) {
      // User not found in Auth, proceed to create
    }

    // Create user in Firebase Auth
    const userRecord = await admin.auth().createUser({
      email: DEFAULT_OWNER.email,
      password: DEFAULT_OWNER.password,
      displayName: DEFAULT_OWNER.name,
      emailVerified: false,
    });

    // Create user profile in Realtime Database
    await db.ref('users').child(userRecord.uid).set({
      name: DEFAULT_OWNER.name,
      email: DEFAULT_OWNER.email.toLowerCase(),
      role: DEFAULT_OWNER.role,
      must_change_password: DEFAULT_OWNER.mustChangePassword ? 1 : 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    console.log('Default owner created:', userRecord.uid);
    return { success: true, uid: userRecord.uid };
  } catch (error) {
    console.error('Error creating default owner:', error);
    throw new functions.https.HttpsError('internal', 'Failed to create default owner: ' + error.message);
   }
});

// Callable: Get all users (id and email only)
exports.getUsers = functions.https.onCall(async (data, context) => {
  try {
    const snapshot = await db.ref('users').once('value');
    const users = [];
    snapshot.forEach((childSnapshot) => {
      const user = childSnapshot.val();
      users.push({
        id: childSnapshot.key,
        email: user.email || null,
      });
    });
    return { users };
  } catch (error) {
    console.error('Error fetching users:', error);
    throw new functions.https.HttpsError('internal', 'Failed to fetch users');
  }
});

// Callable: Send password reset email with 6-digit code
exports.sendPasswordReset = functions.https.onCall(async (data, context) => {
  const { email, token } = data;
  if (!email || !token) {
    throw new functions.https.HttpsError('invalid-argument', 'Email and token are required');
  }

  const subject = 'Real Galaxy Academy - Password Reset Code';
  const text = `
Dear User,

We received a request to reset your password for your Real Galaxy Academy account.

Your 6-digit verification code is: ${token}

This code will expire in 10 minutes.

If you did not request a password reset, please ignore this email or contact support.

Best regards,
Real Galaxy Academy
`;

  try {
    const transporter = getTransporter();
    await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || 'Real Galaxy Academy'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || 'noreply@realgalaxyacademy.com'}>`,
      to: email,
      subject: subject,
      text: text,
    });
    return { success: true };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw new functions.https.HttpsError('internal', 'Failed to send email');
  }
});

// Callable: Complete email-based password reset
exports.completeEmailPasswordReset = functions.https.onCall(async (data, context) => {
  const { email, code, newPassword } = data;

  if (!email || !code || !newPassword) {
    throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
  }

  // Validate password strength
  if (newPassword.length < 8 || newPassword.length > 12) {
    throw new functions.https.HttpsError('invalid-argument', 'Password must be 8-12 characters');
  }
  if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    throw new functions.https.HttpsError('invalid-argument', 'Password must contain letters and numbers');
  }

  try {
    // Find user by email
    const userRecord = await admin.auth().getUserByEmail(email);
    if (!userRecord) {
      throw new functions.https.HttpsError('not-found', 'User not found');
    }

    // Verify reset code from database
    const codeRef = db.ref('password_reset_codes').child(userRecord.uid);
    const codeSnapshot = await codeRef.once('value');

    if (!codeSnapshot.exists()) {
      throw new functions.https.HttpsError('not-found', 'Invalid or expired reset code');
    }

    const codeData = codeSnapshot.val();

    if (codeData.code !== code) {
      throw new functions.https.HttpsError('permission-denied', 'Invalid reset code');
    }

    const expiresAt = new Date(codeData.expires_at);
    if (expiresAt < new Date()) {
      await codeRef.remove();
      throw new functions.https.HttpsError('deadline-exceeded', 'Reset code has expired');
    }

    if (codeData.used) {
      throw new functions.https.HttpsError('failed-precondition', 'Reset code already used');
    }

    // Update password in Firebase Auth (admin)
    await admin.auth().updateUser(userRecord.uid, {
      password: newPassword,
    });

    // Mark code as used
    await codeRef.update({
      used: true,
      used_at: new Date().toISOString(),
    });

    console.log('Password reset completed for:', email);
    return { success: true, userId: userRecord.uid };
  } catch (error) {
    console.error('Error completing email password reset:', error);
    if (error instanceof functions.https.HttpsError) {
      throw error;
    }
    throw new functions.https.HttpsError('internal', 'Failed to reset password');
  }
});
