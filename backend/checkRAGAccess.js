const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-knowledge-repo', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const Knowledge = require('./models/Knowledge');
const User = require('./models/User');

async function checkRAGAccess() {
  try {
    console.log('\n=== RAG ACCESS DIAGNOSTIC ===\n');

    // Check total knowledge count
    const totalKnowledge = await Knowledge.countDocuments();
    console.log(`Total Knowledge Documents: ${totalKnowledge}`);

    // Check documents with embeddings
    const withEmbeddings = await Knowledge.countDocuments({
      embeddingsProcessed: true,
      embeddings: { $exists: true, $ne: null }
    });
    console.log(`Documents with Embeddings: ${withEmbeddings}`);

    // Check documents without embeddings
    const withoutEmbeddings = await Knowledge.countDocuments({
      $or: [
        { embeddingsProcessed: false },
        { embeddingsProcessed: { $exists: false } },
        { embeddings: { $exists: false } },
        { embeddings: null }
      ]
    });
    console.log(`Documents without Embeddings: ${withoutEmbeddings}`);

    // List all users
    console.log('\n=== USERS ===');
    const users = await User.find({}, 'name email role');
    users.forEach(user => {
      console.log(`- ${user.name} (${user.email}) - Role: ${user.role || 'user'}`);
    });

    // Check knowledge by creator
    console.log('\n=== KNOWLEDGE BY CREATOR ===');
    const knowledgeItems = await Knowledge.find({}, 'title createdBy embeddingsProcessed')
      .populate('createdBy', 'name email');
    
    knowledgeItems.forEach(item => {
      const creator = item.createdBy?.email || 'Unknown';
      const hasEmbeddings = item.embeddingsProcessed ? '✓' : '✗';
      console.log(`${hasEmbeddings} "${item.title}" - Created by: ${creator}`);
    });

    // Check if all knowledge is accessible to all users
    console.log('\n=== ACCESSIBILITY TEST ===');
    const publicKnowledge = await Knowledge.find({
      embeddingsProcessed: true,
      embeddings: { $exists: true, $ne: null }
    }, 'title createdBy').populate('createdBy', 'email');

    console.log(`\nKnowledge accessible for RAG: ${publicKnowledge.length} documents`);
    console.log('These documents should be searchable by ANY logged-in user:\n');
    publicKnowledge.forEach(item => {
      const creator = item.createdBy?.email || 'System';
      console.log(`  - "${item.title}" (Created by: ${creator})`);
    });

    console.log('\n=== RECOMMENDATION ===');
    if (withoutEmbeddings > 0) {
      console.log(`⚠️  ${withoutEmbeddings} documents need embeddings generated.`);
      console.log('   Run: POST /api/rag/rebuild-embeddings (requires admin)');
    } else {
      console.log('✓ All documents have embeddings. RAG should work for all users.');
    }

    console.log('\n');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

checkRAGAccess();
