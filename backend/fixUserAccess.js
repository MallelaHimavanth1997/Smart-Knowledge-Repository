const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-knowledge-repo', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const User = require('./models/User');

async function fixUserAccess() {
  try {
    console.log('\n=== USER ACCESS FIX ===\n');

    // Find the second user
    const user = await User.findOne({ email: 'mallela@gmail.com' });
    
    if (!user) {
      console.log('User mallela@gmail.com not found. Creating new user...');
      
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('Gaanvika@2021', salt);
      
      const newUser = await User.create({
        name: 'Mallela',
        email: 'mallela@gmail.com',
        password: hashedPassword,
        role: 'user'
      });
      
      console.log(`✓ Created user: ${newUser.email}`);
    } else {
      console.log(`Found user: ${user.email}`);
      console.log(`Name: ${user.name}`);
      console.log(`Role: ${user.role || 'user'}`);
      
      // Reset password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('Gaanvika@2021', salt);
      
      user.password = hashedPassword;
      await user.save();
      
      console.log('\n✓ Password reset to: Gaanvika@2021');
    }

    console.log('\n=== ALL USERS ===');
    const allUsers = await User.find({}, 'name email role');
    allUsers.forEach(u => {
      console.log(`- ${u.name} (${u.email}) - ${u.role || 'user'}`);
    });

    console.log('\n✓ User access fixed! Both users can now login with password: Gaanvika@2021\n');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

fixUserAccess();
