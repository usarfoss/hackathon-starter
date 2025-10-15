#!/usr/bin/env node

/**
 * Migration script to add gravatar profile pictures to existing users
 * Run this script after deploying the profile picture feature
 */

const mongoose = require('mongoose');
const User = require('../models/User');

async function migrateProfilePictures() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hackathon-starter');
    console.log('Connected to MongoDB');

    // Find all users without profilePictures array or with empty array
    const users = await User.find({
      $or: [
        { profilePictures: { $exists: false } },
        { profilePictures: { $size: 0 } }
      ]
    });

    console.log(`Found ${users.length} users to migrate`);

    let migratedCount = 0;
    for (const user of users) {
      try {
        // Initialize profilePictures array if it doesn't exist
        if (!user.profilePictures) {
          user.profilePictures = [];
        }

        // Add gravatar if not present
        const hasGravatar = user.profilePictures.some(pic => pic.source === 'gravatar');
        if (!hasGravatar) {
          const gravatarUrl = user.gravatar();
          user.profilePictures.push({
            source: 'gravatar',
            url: gravatarUrl,
            isSelected: true
          });

          // Set profile picture if not set
          if (!user.profile.picture) {
            user.profile.picture = gravatarUrl;
          }

          await user.save();
          migratedCount++;
          console.log(`Migrated user: ${user.email}`);
        }
      } catch (error) {
        console.error(`Error migrating user ${user.email}:`, error.message);
      }
    }

    console.log(`Migration completed. ${migratedCount} users migrated.`);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

// Run the migration
if (require.main === module) {
  migrateProfilePictures();
}

module.exports = migrateProfilePictures;