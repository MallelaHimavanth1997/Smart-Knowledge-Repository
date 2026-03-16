const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-knowledge-repo', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const User = require('./models/User');

async function testLogin() {
  try {
    console.log('\n=== TESTING LOGIN FOR mallela@gmail.com ===\n');

    // Find user
    const user = await User.findOne({ email: 'mallela@gmail.com' }).select('+password');
    
    if (!user) {
      console.log('❌ User not found!');
      return;
    }

    console.log(`✓ User found: ${user.name} (${user.email})`);
    console.log(`  Role: ${user.role || 'user'}`);
    console.log(`  Password hash exists: ${!!user.password}`);
    console.log(`  Password hash length: ${user.password?.length || 0}`);

    // Test password
    const testPassword = 'Gaanvika@2021';
    console.log(`\nTesting password: ${testPassword}`);
    
    const isMatch = await bcrypt.compare(testPassword, user.password);
    console.log(`Password match: ${isMatch ? '✓ YES' : '❌ NO'}`);

    if (!isMatch) {
      console.log('\n❌ Password does not match! Resetting...');
      
      // Create new hash
      const salt = await bcrypt.genSalt(10);
      const newHash = await bcrypt.hash(testPassword, salt);
      
      // Update directly in DB
      await User.updateOne(
        { email: 'mallela@gmail.com' },
        { $set: { password: newHash } }
      );
      
      console.log('✓ Password updated in database');
      
      // Verify again
      const updatedUser = await User.findOne({ email: 'mallela@gmail.com' }).select('+password');
      const newMatch = await bcrypt.compare(testPassword, updatedUser.password);
      console.log(`Verification: ${newMatch ? '✓ PASSWORD NOW WORKS' : '❌ STILL NOT WORKING'}`);
    }

    console.log('\n=== ALL USERS WITH PASSWORD STATUS ===');
    const allUsers = await User.find({}).select('+password');
    for (const u of allUsers) {
      const pwMatch = await bcrypt.compare('Gaanvika@2021', u.password);
      console.log(`${u.email}: ${pwMatch ? '✓' : '❌'} Password: Gaanvika@2021`);
    }

    console.log('\n');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

testLogin();
