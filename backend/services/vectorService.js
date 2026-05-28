const { pipeline } = require('@xenova/transformers');

class VectorService {
  constructor() {
    this.embedder = null;
    this.isLoading = true;
  }

  async initialize() {
    try {
      console.log("🔄 Loading embedding model (all-MiniLM-L6-v2)...");
      this.embedder = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
      this.isLoading = false;
      console.log("✅ Embedding model loaded successfully");
    } catch (error) {
      console.error("❌ Error loading model:", error.message);
      this.isLoading = false;
    }
  }

  async getEmbedding(text) {
    if (!this.embedder) {
      await this.initialize();
    }
    
    try {
      // Limit text length for performance
      const truncatedText = text.substring(0, 1000);
      const result = await this.embedder(truncatedText, { 
        pooling: 'mean', 
        normalize: true 
      });
      return Array.from(result.data);
    } catch (error) {
      console.error("Error getting embedding:", error);
      return null;
    }
  }

  async chunkResume(resumeText) {
    // Split resume into semantic chunks (paragraphs)
    const paragraphs = resumeText.split(/\n\s*\n/);
    const chunks = [];
    
    for (let i = 0; i < paragraphs.length; i++) {
      const para = paragraphs[i].trim();
      if (para.length > 50) {
        chunks.push({
          id: i,
          text: para,
          embedding: await this.getEmbedding(para)
        });
      }
    }
    
    return chunks;
  }
}

module.exports = new VectorService();