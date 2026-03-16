require('dotenv').config();
const mongoose = require('mongoose');
const Knowledge = require('./models/Knowledge');

const checkKnowledgeContent = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // Find SQL entry
    const sqlEntry = await Knowledge.findOne({ title: 'SQL' });
    
    if (sqlEntry) {
      console.log('📄 SQL Entry Details:');
      console.log('='.repeat(80));
      console.log(`Title: ${sqlEntry.title}`);
      console.log(`Category: ${sqlEntry.category}`);
      console.log(`Content Length: ${sqlEntry.content?.length || 0} characters`);
      console.log(`Content: ${sqlEntry.content?.substring(0, 500)}...`);
      console.log(`\nTags: ${sqlEntry.tags?.join(', ') || 'None'}`);
      console.log(`Summary: ${sqlEntry.aiSummary || 'None'}`);
      console.log(`Keywords: ${sqlEntry.aiKeywords?.join(', ') || 'None'}`);
      console.log('='.repeat(80));
    } else {
      console.log('❌ SQL entry not found');
    }
    
    // Check text search
    console.log('\n🔍 Testing Text Search for "SQL":');
    const textResults = await Knowledge.find(
      { $text: { $search: 'SQL' } }
    ).limit(5);
    console.log(`   Found ${textResults.length} results via text search`);
    
    // Check regex search
    console.log('\n🔍 Testing Regex Search for "SQL":');
    const regexResults = await Knowledge.find({
      $or: [
        { title: { $regex: 'SQL', $options: 'i' } },
        { content: { $regex: 'SQL', $options: 'i' } }
      ]
    }).limit(5);
    console.log(`   Found ${regexResults.length} results via regex search`);
    regexResults.forEach((r, i) => {
      console.log(`   [${i + 1}] ${r.title}`);
    });
    
    // Check indexes
    console.log('\n📊 Database Indexes:');
    const indexes = await Knowledge.collection.getIndexes();
    console.log(JSON.stringify(indexes, null, 2));
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Database connection closed.');
    process.exit(0);
  }
};

checkKnowledgeContent();
