const crypto = require('crypto');
const bcrypt = require('@node-rs/bcrypt');
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: { type: String, unique: true, required: true },
    password: String,

    passwordResetToken: String,
    passwordResetExpires: Date,
    passwordResetIpHash: String,

    emailVerificationToken: String,
    emailVerificationExpires: Date,
    emailVerificationIpHash: String,
    emailVerified: { type: Boolean, default: false },

    loginToken: String,
    loginExpires: Date,
    loginIpHash: String,

    discord: String,
    facebook: String,
    github: String,
    google: String,
    linkedin: String,
    quickbooks: String,
    steam: String,
    trakt: String,
    tumblr: String,
    twitch: String,
    x: String,

    tokens: Array,

    profile: {
      name: String,
      gender: String,
      location: String,
      website: String,
      picture: String,
    },

    profilePictures: [
      {
        provider: String,
        url: String,
      },
    ],
    selectedProfilePicture: String,
  },
  { timestamps: true },
);

// Indexes for verification fileds that are queried
userSchema.index({ passwordResetToken: 1 });
userSchema.index({ emailVerificationToken: 1 });
userSchema.index({ loginToken: 1 });

// Virtual properties for checking token expiration
userSchema.virtual('isPasswordResetExpired').get(function checkPasswordResetExpiration() {
  return Date.now() > this.passwordResetExpires;
});

userSchema.virtual('isEmailVerificationExpired').get(function checkEmailVerificationExpiration() {
  return Date.now() > this.emailVerificationExpires;
});

userSchema.virtual('isLoginExpired').get(function checkLoginTokenExpiration() {
  return Date.now() > this.loginExpires;
});

// Middleware to clear expired tokens on save
userSchema.pre('save', function clearExpiredTokens(next) {
  const now = Date.now();

  if (this.passwordResetExpires && this.passwordResetExpires < now) {
    this.passwordResetToken = undefined;
    this.passwordResetExpires = undefined;
    this.passwordResetIpHash = undefined;
  }

  if (this.emailVerificationExpires && this.emailVerificationExpires < now) {
    this.emailVerificationToken = undefined;
    this.emailVerificationExpires = undefined;
    this.emailVerificationIpHash = undefined;
  }

  if (this.loginExpires && this.loginExpires < now) {
    this.loginToken = undefined;
    this.loginExpires = undefined;
    this.loginIpHash = undefined;
  }

  next();
});

// Password hash middleware
userSchema.pre('save', async function hashPassword(next) {
  const user = this;
  if (!user.isModified('password')) {
    return next();
  }
  try {
    user.password = await bcrypt.hash(user.password, 10);
    next();
  } catch (err) {
    next(err);
  }
});

// Helper method for validating password for login by password strategy
userSchema.methods.comparePassword = async function comparePassword(candidatePassword, cb) {
  try {
    cb(null, await bcrypt.verify(candidatePassword, this.password));
  } catch (err) {
    cb(err);
  }
};

// Helper method for getting gravatar
userSchema.methods.gravatar = function gravatarUrl(size) {
  if (!size) {
    size = 200;
  }
  if (!this.email) {
    return `https://gravatar.com/avatar/00000000000000000000000000000000?s=${size}&d=retro`;
  }
  const sha256 = crypto.createHash('sha256').update(this.email).digest('hex');
  return `https://gravatar.com/avatar/${sha256}?s=${size}&d=retro`;
};

// Helper method for getting current profile picture
userSchema.methods.getCurrentProfilePicture = function getCurrentProfilePicture(size = 200) {
  // If user has selected a specific profile picture, use that
  if (this.selectedProfilePicture) {
    return this.selectedProfilePicture;
  }
  // Otherwise fall back to the old profile.picture for backwards compatibility
  if (this.profile.picture) {
    return this.profile.picture;
  }
  // Finally, fall back to gravatar
  return this.gravatar(size);
};

// Helper method for adding a profile picture to the array
userSchema.methods.addProfilePicture = function addProfilePicture(provider, url) {
  if (!url) return;

  // Check if picture already exists for this provider
  const existingIndex = this.profilePictures.findIndex((pic) => pic.provider === provider);

  if (existingIndex !== -1) {
    // Update existing picture
    this.profilePictures[existingIndex].url = url;
  } else {
    // Add new picture
    this.profilePictures.push({ provider, url });
  }

  // If this is the first picture or profile.picture is not set, set it as the current one
  if (!this.profile.picture) {
    this.profile.picture = url;
    this.selectedProfilePicture = url;
  }
};

// Helper methods for creating hashed IP addresses
// This is used to prevent CSRF attacks by ensuring that the token is valid for
// the IP address it was generated from
userSchema.statics.hashIP = function hashIP(ip) {
  return crypto.createHash('sha256').update(ip).digest('hex');
};

// Helper methods for token generation
userSchema.statics.generateToken = function generateToken() {
  return crypto.randomBytes(32).toString('hex');
};

// Helper methods for token verification
userSchema.methods.verifyTokenAndIp = function verifyTokenAndIp(token, ip, tokenType) {
  const hashedIp = this.constructor.hashIP(ip);
  const tokenField = `${tokenType}Token`;
  const ipHashField = `${tokenType}IpHash`;
  const expiresField = `${tokenType}Expires`;

  // Comparing tokens in a timing-safe manner
  // This is to harden against timing attacks (CWE-208: Observable Timing Discrepancy)
  try {
    // First check if we have all required values
    if (!this[tokenField] || !token || !this[ipHashField] || !hashedIp) {
      return false;
    }

    // For plain string tokens, use Buffer.from without 'hex'
    const storedToken = Buffer.from(this[tokenField]);
    const inputToken = Buffer.from(token);

    // Ensure both buffers are the same length before comparing
    if (storedToken.length !== inputToken.length) {
      return false;
    }

    return crypto.timingSafeEqual(storedToken, inputToken) && this[ipHashField] === hashedIp && this[expiresField] > Date.now();
  } catch (err) {
    console.log(err);
    return false;
  }
};

const User = mongoose.model('User', userSchema);

module.exports = User;
