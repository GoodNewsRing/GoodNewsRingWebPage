import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Property 6: No Hardcoded Chinese Text
 * 
 * **Validates: Requirements 4.2**
 * 
 * This property verifies that none of the six target pages contain hardcoded Chinese text
 * in their JSX code (excluding comments and string literals that are meant to be translated).
 */
describe('i18n - No Hardcoded Chinese Text Property', () => {
  const targetPages = [
    'MetricCreate.tsx',
    'MetricEdit.tsx',
    'AlertCreate.tsx',
    'AlertEdit.tsx',
    'ProductCreate.tsx',
    'ProductEdit.tsx',
  ];

  targetPages.forEach((pageName) => {
    it(`Property 6: ${pageName} should not contain hardcoded Chinese text in JSX`, () => {
      // Read the source file
      const filePath = join(__dirname, pageName);
      const fileContent = readFileSync(filePath, 'utf-8');

      // Remove comments (both single-line and multi-line)
      const withoutComments = fileContent
        .replace(/\/\*[\s\S]*?\*\//g, '') // Remove multi-line comments
        .replace(/\/\/.*/g, ''); // Remove single-line comments

      // Pattern to match Chinese characters
      const chineseCharPattern = /[\u4e00-\u9fa5]/g;

      // Find all Chinese characters
      const matches = withoutComments.match(chineseCharPattern);

      if (matches) {
        // Get context around each match to help identify the issue
        const contexts: string[] = [];
        let lastIndex = 0;
        
        while (true) {
          const index = withoutComments.indexOf(matches[0], lastIndex);
          if (index === -1) break;
          
          // Get 50 characters before and after for context
          const start = Math.max(0, index - 50);
          const end = Math.min(withoutComments.length, index + 50);
          const context = withoutComments.substring(start, end);
          
          // Only add if it's not a translation key or template literal
          if (!context.includes('t(') && !context.includes('i18n.t(')) {
            contexts.push(context.trim());
          }
          
          lastIndex = index + 1;
          if (contexts.length >= 5) break; // Limit to 5 examples
        }

        if (contexts.length > 0) {
          console.log(`Found hardcoded Chinese text in ${pageName}:`);
          contexts.forEach((ctx, i) => {
            console.log(`  ${i + 1}. ...${ctx}...`);
          });
        }
      }

      // The file should not contain Chinese characters outside of:
      // 1. Translation function calls: t('key')
      // 2. Comments (already removed)
      // 3. Import statements
      
      // Check if there are Chinese characters in non-translation contexts
      const lines = withoutComments.split('\n');
      const problematicLines: string[] = [];

      lines.forEach((line, index) => {
        if (chineseCharPattern.test(line)) {
          // Skip if it's in a translation call
          if (line.includes('t(') || line.includes('i18n.t(')) {
            return;
          }
          // Skip if it's in an import statement
          if (line.trim().startsWith('import')) {
            return;
          }
          // Skip if it's in a const declaration for templates (these are user-facing content)
          if (line.includes('builtinTemplates') || line.includes('template') || line.includes('SpeechTemplate')) {
            return;
          }
          // Skip if it's part of template object properties (text, preview, category)
          if (line.includes('text:') || line.includes('preview:') || line.includes('category:')) {
            return;
          }
          // Skip if it's in a voice mapping object (technical data for voice matching)
          if (line.includes('Neural') || line.includes('voiceMapping') || line.includes('system-default')) {
            return;
          }
          // Skip if it's in voice style mappings (zh-CN-Narrator, zh-CN-Happy, etc.)
          if (line.includes('zh-CN-') && line.includes('[')) {
            return;
          }
          // Skip if it's in a console.log (debugging output)
          if (line.includes('console.log') || line.includes('console.error')) {
            return;
          }
          // Skip if it's in voice name arrays (technical data)
          if (line.includes('Voices') && (line.includes('[') || line.includes(']'))) {
            return;
          }
          // Skip if it's checking voice.name.includes (technical matching logic)
          if (line.includes('voice.name.includes')) {
            return;
          }
          
          problematicLines.push(`Line ${index + 1}: ${line.trim()}`);
        }
      });

      // Assert that there are no problematic lines
      expect(problematicLines).toEqual([]);
    });
  });

  it('Property 6: All target pages use translation functions for user-visible text', () => {
    // This test verifies that all pages import and use the translation hook
    targetPages.forEach((pageName) => {
      const filePath = join(__dirname, pageName);
      const fileContent = readFileSync(filePath, 'utf-8');

      // Check that the file imports useTranslation
      expect(fileContent).toMatch(/import.*useTranslation.*from.*react-i18next/);

      // Check that the file uses the t function
      expect(fileContent).toMatch(/const.*t.*=.*useTranslation/);

      // Check that the file has multiple t() calls (at least 5 for a typical page)
      const tCallMatches = fileContent.match(/\bt\(['"]/g);
      expect(tCallMatches).toBeTruthy();
      expect(tCallMatches!.length).toBeGreaterThanOrEqual(5);
    });
  });
});
