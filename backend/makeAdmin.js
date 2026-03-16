require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const makeAdmin = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB successfully!\n');
    
    // Get the user by email
    const userEmail = 'mallelahimavanth@gmail.com';
    
    const user = await User.findOne({ email: userEmail });
    
    if (!user) {
      console.log('❌ User not found with email:', userEmail);
      process.exit(1);
    }
    
    console.log('📋 Current User Details:');
    console.log(`   Name: ${user.name}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Current Role: ${user.role || 'user'}`);
    console.log('');
    
    // Update role to admin
    user.role = 'admin';
    await user.save();
    
    console.log('✅ User role updated successfully!');
    console.log('');
    console.log('📋 Updated User Details:');
    console.log(`   Name: ${user.name}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   New Role: ${user.role}`);
    console.log('');
    console.log('🎉 User is now an Administrator!');
    console.log('');
    console.log('💡 Please log out and log back in to see admin features.');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed.');
    process.exit(0);
  }
};

makeAdmin();
