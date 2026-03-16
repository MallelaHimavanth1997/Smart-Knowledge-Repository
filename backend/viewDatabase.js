require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Knowledge = require('./models/Knowledge');

const viewDatabase = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB successfully!\n');
    
    console.log('📊 DATABASE: smart-knowledge-repo');
    console.log('=' .repeat(80));
    
    // Get Users
    const users = await User.find().select('-password');
    console.log(`\n👥 USERS COLLECTION (${users.length} records):`);
    console.log('-'.repeat(80));
    
    if (users.length === 0) {
      console.log('No users found in database.');
    } else {
      users.forEach((user, index) => {
        console.log(`\n[${index + 1}] User Details:`);
        console.log(`   ID: ${user._id}`);
        console.log(`   Name: ${user.name}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Role: ${user.role || 'user'}`);
        console.log(`   Created: ${user.createdAt}`);
        console.log(`   Avatar: ${user.avatar || 'Not set'}`);
      });
    }
    
    // Get Knowledge entries
    const knowledgeCount = await Knowledge.countDocuments();
    console.log(`\n\n📚 KNOWLEDGE COLLECTION (${knowledgeCount} records)`);
    console.log('-'.repeat(80));
    
    if (knowledgeCount > 0) {
      const knowledgeEntries = await Knowledge.find()
        .limit(5)
        .sort({ createdAt: -1 });
      
      console.log(`\nShowing last 5 entries:\n`);
      knowledgeEntries.forEach((entry, index) => {
        console.log(`[${index + 1}] ${entry.title}`);
        console.log(`    Category: ${entry.category}`);
        console.log(`    User ID: ${entry.userId || 'Unknown'}`);
        console.log(`    Tags: ${entry.tags.join(', ') || 'None'}`);
        console.log(`    Created: ${entry.createdAt}`);
        console.log('');
      });
    } else {
      console.log('No knowledge entries found.');
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('✅ Database query completed successfully!');
    
  } catch (error) {
    console.error('❌ Error connecting to database:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed.');
    process.exit(0);
  }
};

viewDatabase();
