/**
 * CLI 验证模块单元测试
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync } from 'fs';
import {
  validateInputFiles,
  validateCLIInput,
  printValidationErrors,
  printValidationWarnings,
  InputFileType,
  ValidationErrorCode,
} from '../src/cli/validation.js';

// Mock fs.existsSync
vi.mock('fs', () => ({
  existsSync: vi.fn(),
}));

describe('CLI 验证模块', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // 默认所有文件都存在
    vi.mocked(existsSync).mockReturnValue(true);
  });

  describe('validateInputFiles', () => {
    it('应该通过有效的必填文件', () => {
      const items = [
        { path: 'medications.csv', type: InputFileType.MEDICATION, required: true },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该通过同时有药品和检验文件的输入', () => {
      const items = [
        { path: 'medications.csv', type: InputFileType.MEDICATION, required: true },
        { path: 'labs.xlsx', type: InputFileType.LAB, required: false },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该通过同时有药品、检验和护理文件的输入', () => {
      const items = [
        { path: 'medications.csv', type: InputFileType.MEDICATION, required: true },
        { path: 'labs.xlsx', type: InputFileType.LAB, required: false },
        { path: 'nursing.json', type: InputFileType.NURSING, required: false },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('缺少必填的药品文件应该报错', () => {
      const items = [
        { path: '', type: InputFileType.MEDICATION, required: true },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe(ValidationErrorCode.MEDICATION_FILE_REQUIRED);
    });

    it('药品文件指定但文件不存在应该报错', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const items = [
        { path: 'nonexistent.csv', type: InputFileType.MEDICATION, required: true },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe(ValidationErrorCode.FILE_NOT_FOUND);
    });

    it('不支持的文件格式应该报错', () => {
      const items = [
        { path: 'data.xml', type: InputFileType.LAB, required: false },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe(ValidationErrorCode.UNSUPPORTED_FORMAT);
    });

    it('非必填文件未提供时不应该报错', () => {
      const items = [
        { path: 'medications.csv', type: InputFileType.MEDICATION, required: true },
        { path: '', type: InputFileType.LAB, required: false },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('只提供药品时应该有警告建议同时提供其他数据', () => {
      const items = [
        { path: 'medications.csv', type: InputFileType.MEDICATION, required: true },
        { path: '', type: InputFileType.LAB, required: false },
        { path: '', type: InputFileType.NURSING, required: false },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(true);
      expect(result.warnings.some(w => w.message.includes('建议同时提供'))).toBe(true);
    });

    it('只提供药品和护理（无检验）不应该有警告', () => {
      const items = [
        { path: 'medications.csv', type: InputFileType.MEDICATION, required: true },
        { path: '', type: InputFileType.LAB, required: false },
        { path: 'nursing.json', type: InputFileType.NURSING, required: false },
      ];

      const result = validateInputFiles(items);

      expect(result.valid).toBe(true);
      // 有护理数据时不应该警告
      expect(result.warnings.filter(w => w.message.includes('建议同时提供'))).toHaveLength(0);
    });

    it('所有支持的文件格式都应该通过验证', () => {
      const formats = ['.csv', '.xlsx', '.xls', '.json'];

      for (const format of formats) {
        const items = [
          { path: `data${format}`, type: InputFileType.LAB, required: false },
        ];

        const result = validateInputFiles(items);
        expect(result.valid).toBe(true, `Format ${format} should be valid`);
      }
    });
  });

  describe('validateCLIInput', () => {
    it('应该验证完整的CLI参数', () => {
      const result = validateCLIInput({
        medications: 'medications.csv',
        labs: 'labs.xlsx',
        nursing: 'nursing.json',
      });

      expect(result.valid).toBe(true);
    });

    it('应该验证只有必填参数的CLI参数', () => {
      const result = validateCLIInput({
        medications: 'medications.csv',
      });

      expect(result.valid).toBe(true);
    });

    it('缺少 medications 应该报错', () => {
      const result = validateCLIInput({
        medications: '',
        labs: 'labs.xlsx',
      });

      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe(ValidationErrorCode.MEDICATION_FILE_REQUIRED);
    });

    it('不支持的格式应该报错', () => {
      const result = validateCLIInput({
        medications: 'data.pdf',
      });

      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe(ValidationErrorCode.UNSUPPORTED_FORMAT);
    });

    it('文件不存在应该报错', () => {
      vi.mocked(existsSync).mockReturnValue(false);

      const result = validateCLIInput({
        medications: 'nonexistent.csv',
      });

      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe(ValidationErrorCode.FILE_NOT_FOUND);
    });
  });

  describe('printValidationErrors', () => {
    it('不应该对有效结果输出任何内容', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const result: ReturnType<typeof validateCLIInput> = {
        valid: true,
        errors: [],
        warnings: [],
      };

      printValidationErrors(result);

      expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('应该对无效结果输出错误信息', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const result: ReturnType<typeof validateCLIInput> = {
        valid: false,
        errors: [
          { field: '处方', message: '文件不存在', code: ValidationErrorCode.FILE_NOT_FOUND },
        ],
        warnings: [],
      };

      printValidationErrors(result);

      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toContain('输入验证失败');
    });
  });

  describe('printValidationWarnings', () => {
    it('不应该对没有警告的结果输出任何内容', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const result: ReturnType<typeof validateCLIInput> = {
        valid: true,
        errors: [],
        warnings: [],
      };

      printValidationWarnings(result);

      expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('应该对有警告的结果输出警告信息', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const result: ReturnType<typeof validateCLIInput> = {
        valid: true,
        errors: [],
        warnings: [
          { field: '数据完整性', message: '建议同时提供数据' },
        ],
      };

      printValidationWarnings(result);

      expect(consoleSpy).toHaveBeenCalled();
      expect(consoleSpy.mock.calls[0][0]).toContain('验证警告');
    });
  });
});
