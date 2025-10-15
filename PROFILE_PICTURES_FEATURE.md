# Profile Picture Management Feature

This implementation adds the ability for users to manage their profile pictures from multiple social login sources.

## Features Implemented

### 1. Profile Picture Array
- Added `profilePictures` array to User model to store multiple profile pictures
- Each picture includes:
  - `source`: The provider (gravatar, facebook, google, github, etc.)
  - `url`: The picture URL
  - `isSelected`: Boolean indicating if this is the currently selected picture

### 2. Automatic Picture Collection
- When users link social accounts, their profile pictures are automatically added to the array
- Gravatar is always available as a fallback option
- The first linked account's picture becomes the default selection

### 3. Profile Picture Selection Interface
- Users can view all available profile pictures in their account settings
- Radio button interface allows selecting which picture to use
- Pictures are displayed as thumbnails with the source provider name

### 4. Account Unlinking Integration
- When users unlink a social account, the corresponding profile picture is removed
- If the removed picture was selected, the system automatically selects another available picture
- Gravatar is used as the ultimate fallback

## Files Modified

### Models
- `models/User.js`: Added profilePictures schema and helper methods

### Controllers
- `controllers/user.js`: Added profile picture selection handler and updated account view

### Views
- `views/account/profile.pug`: Added profile picture selection interface

### Configuration
- `config/passport.js`: Updated all OAuth strategies to use new picture management
- `app.js`: Added route for profile picture updates

## API Endpoints

### POST /account/picture
Updates the selected profile picture for the authenticated user.

**Parameters:**
- `pictureSource`: The source of the picture to select (gravatar, facebook, google, etc.)

**Response:**
- Redirects to `/account` with success/error flash message

## User Model Methods

### addProfilePicture(source, url)
Adds or updates a profile picture from a specific source.

### selectProfilePicture(source)
Selects a profile picture as the active one.

### removeProfilePicture(source)
Removes a profile picture from a specific source and handles fallback selection.

## Usage Example

```javascript
// Add a profile picture
user.addProfilePicture('facebook', 'https://graph.facebook.com/123/picture');

// Select a different picture
user.selectProfilePicture('google');

// Remove a picture
user.removeProfilePicture('facebook');

await user.save();
```

## Migration Notes

- Existing users will automatically get gravatar added to their profile pictures array via middleware
- The current `profile.picture` field is maintained for backward compatibility
- For existing deployments, run the migration script: `node scripts/migrate-profile-pictures.js`
- No database schema migration is required as the new fields have default values

## Security Considerations

- Profile picture URLs are validated to come from trusted OAuth providers
- CSRF protection is maintained for the picture selection form
- User authentication is required for all profile picture operations