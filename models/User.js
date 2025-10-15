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
    microsoft: String,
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

    profilePictures: [{
      source: { type: String, required: true }, // 'gravatar', 'facebook', 'google', etc.
      url: { type: String, required: true },
      isSelected: { type: Boolean, default: false }
    }],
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

// Middleware to ensure gravatar is always available
userSchema.pre('save', function ensureGravatar(next) {
  // Ensure gravatar is always available as an option
  const hasGravatar = this.profilePictures.some(pic => pic.source === 'gravatar');
  
  if (!hasGravatar) {
    const gravatarUrl = this.gravatar();
    this.profilePictures.push({
      source: 'gravatar',
      url: gravatarUrl,
      isSelected: this.profilePictures.length === 0 || !this.profile.picture
    });
    
    // If no picture is set, use gravatar
    if (!this.profile.picture) {
      this.profile.picture = gravatarUrl;
    }
  }
  
  next();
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

// Helper method for managing profile pictures
userSchema.methods.addProfilePicture = function addProfilePicture(source, url) {
  // Remove existing picture from same source
  this.profilePictures = this.profilePictures.filter(pic => pic.source !== source);
  
  // Add new picture
  this.profilePictures.push({ source, url, isSelected: false });
  
  // If this is the first picture or no picture is selected, make it the selected one
  if (this.profilePictures.length === 1 || !this.profilePictures.some(pic => pic.isSelected)) {
    this.profilePictures[this.profilePictures.length - 1].isSelected = true;
    this.profile.picture = url;
  }
};

userSchema.methods.selectProfilePicture = function selectProfilePicture(source) {
  // Deselect all pictures
  this.profilePictures.forEach(pic => { pic.isSelected = false; });
  
  // Select the specified picture
  const selectedPic = this.profilePictures.find(pic => pic.source === source);
  if (selectedPic) {
    selectedPic.isSelected = true;
    this.profile.picture = selectedPic.url;
    return true;
  }
  return false;
};

userSchema.methods.removeProfilePicture = function removeProfilePicture(source) {
  const wasSelected = this.profilePictures.find(pic => pic.source === source && pic.isSelected);
  this.profilePictures = this.profilePictures.filter(pic => pic.source !== source);
  
  // If the removed picture was selected, select another one or fallback to gravatar
  if (wasSelected) {
    if (this.profilePictures.length > 0) {
      this.profilePictures[0].isSelected = true;
      this.profile.picture = this.profilePictures[0].url;
    } else {
      this.profile.picture = this.gravatar();
    }
  }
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
