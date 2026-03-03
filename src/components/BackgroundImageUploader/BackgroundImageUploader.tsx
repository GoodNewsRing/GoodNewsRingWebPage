import React, { useState, useCallback } from 'react';
import { Upload, Input, Switch, Slider, Button, message, Space, Spin, Typography, Row, Col, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  UploadOutlined,
  DeleteOutlined,
  LinkOutlined,
  PictureOutlined,
  CheckCircleOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import type { UploadProps } from 'antd';
import {
  validateImageFile,
  validateImageURL,
  loadAndValidateImageURL,
  formatFileSize,
  MAX_IMAGE_SIZE,
} from '../../utils/imageValidation';
import productDashboardUserSettingsService from '../../services/productDashboardUserSettingsService';
import './BackgroundImageUploader.css';

const { Text } = Typography;

const PRESET_CATEGORY_EN_MAP: Record<string, string> = {
  'Gradient': 'Gradient',
  'Technology': 'Technology',
  'Abstract': 'Abstract',
  'Nature': 'Nature',
  'City': 'City',
  'Space': 'Space',
  'Texture': 'Texture',
};

const PRESET_NAME_EN_MAP: Record<string, string> = {
  'Purple Gradient': 'Purple Gradient',
  'Blue Starfield': 'Blue Starfield',
  'Sunset Gradient': 'Sunset Gradient',
  'Dreamy Pink': 'Dreamy Pink',
  'Warm Orange': 'Warm Orange',
  'Fresh Green': 'Fresh Green',
  'Deep Tech Blue': 'Deep Tech Blue',
  'Circuit Board': 'Circuit Board',
  'Network Nodes': 'Network Nodes',
  'Data Stream': 'Data Stream',
  'Server Room': 'Server Room',
  'Abstract Waves': 'Abstract Waves',
  'Light Trails': 'Light Trails',
  'Geometric Shapes': 'Geometric Shapes',
  'Smoky Mist': 'Smoky Mist',
  'Liquid Metal': 'Liquid Metal',
  'Marble Texture': 'Marble Texture',
  'Mountain Clouds': 'Mountain Clouds',
  'Aurora': 'Aurora',
  'Deep Ocean Blue': 'Deep Ocean Blue',
  'Misty Forest': 'Misty Forest',
  'Starry Sky': 'Starry Sky',
  'Waterfall Flow': 'Waterfall Flow',
  'City Nightscape': 'City Nightscape',
  'Skyline': 'Skyline',
  'Neon Lights': 'Neon Lights',
  'Rainy Street': 'Rainy Street',
  'Galaxy': 'Galaxy',
  'Nebula': 'Nebula',
  'Earth': 'Earth',
  'Moon Surface': 'Moon Surface',
  'Milky Way Arch': 'Milky Way Arch',
  'Dark Texture': 'Dark Texture',
  'Concrete Texture': 'Concrete Texture',
  'Wood Grain': 'Wood Grain',
  'Brushed Metal': 'Brushed Metal',
};

// 内置精美背景图片列表 (使用 Unsplash 免费图片)
const PRESET_BACKGROUNDS = [
  // Gradient类
  {
    id: 'gradient-purple',
    name: 'Purple Gradient',
    url: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=200&q=60',
    category: 'Gradient',
  },
  {
    id: 'gradient-blue',
    name: 'Blue Starfield',
    url: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=200&q=60',
    category: 'Gradient',
  },
  {
    id: 'gradient-sunset',
    name: 'Sunset Gradient',
    url: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=200&q=60',
    category: 'Gradient',
  },
  {
    id: 'gradient-pink',
    name: 'Dreamy Pink',
    url: 'https://images.unsplash.com/photo-1557683311-eac922347aa1?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557683311-eac922347aa1?w=200&q=60',
    category: 'Gradient',
  },
  {
    id: 'gradient-orange',
    name: 'Warm Orange',
    url: 'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=200&q=60',
    category: 'Gradient',
  },
  {
    id: 'gradient-green',
    name: 'Fresh Green',
    url: 'https://images.unsplash.com/photo-1557682260-96773eb01377?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682260-96773eb01377?w=200&q=60',
    category: 'Gradient',
  },
  // Technology类
  {
    id: 'tech-dark',
    name: 'Deep Tech Blue',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=200&q=60',
    category: 'Technology',
  },
  {
    id: 'tech-circuit',
    name: 'Circuit Board',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&q=60',
    category: 'Technology',
  },
  {
    id: 'tech-network',
    name: 'Network Nodes',
    url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=200&q=60',
    category: 'Technology',
  },
  {
    id: 'tech-data',
    name: 'Data Stream',
    url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=200&q=60',
    category: 'Technology',
  },
  {
    id: 'tech-server',
    name: 'Server Room',
    url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=200&q=60',
    category: 'Technology',
  },
  // Abstract类
  {
    id: 'abstract-wave',
    name: 'Abstract Waves',
    url: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=200&q=60',
    category: 'Abstract',
  },
  {
    id: 'abstract-lines',
    name: 'Light Trails',
    url: 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?w=200&q=60',
    category: 'Abstract',
  },
  {
    id: 'abstract-geometric',
    name: 'Geometric Shapes',
    url: 'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=200&q=60',
    category: 'Abstract',
  },
  {
    id: 'abstract-smoke',
    name: 'Smoky Mist',
    url: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=200&q=60',
    category: 'Abstract',
  },
  {
    id: 'abstract-liquid',
    name: 'Liquid Metal',
    url: 'https://images.unsplash.com/photo-1567095761054-7a02e69e5c43?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1567095761054-7a02e69e5c43?w=200&q=60',
    category: 'Abstract',
  },
  {
    id: 'abstract-marble',
    name: 'Marble Texture',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&q=60',
    category: 'Abstract',
  },
  // Nature类
  {
    id: 'nature-mountain',
    name: 'Mountain Clouds',
    url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=200&q=60',
    category: 'Nature',
  },
  {
    id: 'nature-aurora',
    name: 'Aurora',
    url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=200&q=60',
    category: 'Nature',
  },
  {
    id: 'nature-ocean',
    name: 'Deep Ocean Blue',
    url: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=200&q=60',
    category: 'Nature',
  },
  {
    id: 'nature-forest',
    name: 'Misty Forest',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=200&q=60',
    category: 'Nature',
  },
  {
    id: 'nature-stars',
    name: 'Starry Sky',
    url: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=200&q=60',
    category: 'Nature',
  },
  {
    id: 'nature-waterfall',
    name: 'Waterfall Flow',
    url: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=200&q=60',
    category: 'Nature',
  },
  // City类
  {
    id: 'city-night',
    name: 'City Nightscape',
    url: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=200&q=60',
    category: 'City',
  },
  {
    id: 'city-skyline',
    name: 'Skyline',
    url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=200&q=60',
    category: 'City',
  },
  {
    id: 'city-lights',
    name: 'Neon Lights',
    url: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=200&q=60',
    category: 'City',
  },
  {
    id: 'city-rain',
    name: 'Rainy Street',
    url: 'https://images.unsplash.com/photo-1428592953211-077101b2021b?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1428592953211-077101b2021b?w=200&q=60',
    category: 'City',
  },
  // Space类
  {
    id: 'space-galaxy',
    name: 'Galaxy',
    url: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=200&q=60',
    category: 'Space',
  },
  {
    id: 'space-nebula',
    name: 'Nebula',
    url: 'https://images.unsplash.com/photo-1464802686167-b939a6910659?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1464802686167-b939a6910659?w=200&q=60',
    category: 'Space',
  },
  {
    id: 'space-earth',
    name: 'Earth',
    url: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=200&q=60',
    category: 'Space',
  },
  {
    id: 'space-moon',
    name: 'Moon Surface',
    url: 'https://images.unsplash.com/photo-1522030299830-16b8d3d049fe?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1522030299830-16b8d3d049fe?w=200&q=60',
    category: 'Space',
  },
  {
    id: 'space-milkyway',
    name: 'Milky Way Arch',
    url: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=200&q=60',
    category: 'Space',
  },
  // Texture类
  {
    id: 'texture-dark',
    name: 'Dark Texture',
    url: 'https://images.unsplash.com/photo-1557682257-2f9c37a3a5f3?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682257-2f9c37a3a5f3?w=200&q=60',
    category: 'Texture',
  },
  {
    id: 'texture-concrete',
    name: 'Concrete Texture',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&q=60',
    category: 'Texture',
  },
  {
    id: 'texture-wood',
    name: 'Wood Grain',
    url: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=200&q=60',
    category: 'Texture',
  },
  {
    id: 'texture-metal',
    name: 'Brushed Metal',
    url: 'https://images.unsplash.com/photo-1553949345-eb786bb3f7ba?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1553949345-eb786bb3f7ba?w=200&q=60',
    category: 'Texture',
  },
];

interface BackgroundImageUploaderProps {
  imageUrl: string;
  enabled: boolean;
  opacity: number;
  productId: number;
  onImageChange: (url: string) => void;
  onEnabledChange: (enabled: boolean) => void;
  onOpacityChange: (opacity: number) => void;
  onRemove: () => void;
}

const BackgroundImageUploader: React.FC<BackgroundImageUploaderProps> = ({
  imageUrl,
  enabled,
  opacity,
  productId,
  onImageChange,
  onEnabledChange,
  onOpacityChange,
  onRemove,
}) => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const localizePresetName = (name: string) => (i18n.language === 'en-US' ? (PRESET_NAME_EN_MAP[name] || name) : name);
  const localizePresetCategory = (category: string) => (i18n.language === 'en-US' ? (PRESET_CATEGORY_EN_MAP[category] || category) : category);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [inputMode, setInputMode] = useState<'preset' | 'upload' | 'url'>('preset');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);

  // 处理文件上传
  const handleUpload = useCallback(async (file: File) => {
    // 验证文件
    const validationResult = validateImageFile(file);
    if (!validationResult.valid) {
      message.error(validationResult.error);
      return false;
    }

    setUploading(true);
    try {
      const result = await productDashboardUserSettingsService.uploadBackgroundImage(productId, file);
      onImageChange(result.url);
      onEnabledChange(true);
      message.success(l('背景图片上传成功', 'Background image uploaded successfully'));
    } catch (error) {
      console.error('上传失败:', error);
      message.error(l('图片上传失败，请重试', 'Image upload failed, please try again'));
    } finally {
      setUploading(false);
    }

    return false; // 阻止默认上传行为
  }, [productId, onImageChange, onEnabledChange]);

  // 上传配置
  const uploadProps: UploadProps = {
    name: 'image',
    showUploadList: false,
    beforeUpload: handleUpload,
    accept: '.jpg,.jpeg,.png,.webp',
  };

  // 处理URL输入
  const handleUrlSubmit = async () => {
    if (!urlInput.trim()) {
      message.warning(l('请输入图片URL', 'Please enter image URL'));
      return;
    }

    // 验证URL格式
    const urlValidation = validateImageURL(urlInput);
    if (!urlValidation.valid) {
      message.error(urlValidation.error);
      return;
    }

    setUrlLoading(true);
    try {
      // 尝试加载图片验证URL有效性
      const loadResult = await loadAndValidateImageURL(urlInput);
      if (!loadResult.valid) {
        message.error(loadResult.error);
        return;
      }

      // 保存URL到设置
      await productDashboardUserSettingsService.updateBackgroundSettings(productId, {
        background_image_url: urlInput,
        background_image_enabled: true,
      });

      onImageChange(urlInput);
      onEnabledChange(true);
      setUrlInput('');
      message.success(l('背景图片设置成功', 'Background image configured successfully'));
    } catch (error) {
      console.error('设置URL失败:', error);
      message.error(l('设置背景图片失败', 'Failed to set background image'));
    } finally {
      setUrlLoading(false);
    }
  };

  // 处理删除背景图片
  const handleRemove = async () => {
    try {
      await productDashboardUserSettingsService.deleteBackgroundImage(productId);
      onRemove();
      message.success(l('背景图片已删除', 'Background image deleted'));
    } catch (error) {
      console.error('删除失败:', error);
      message.error(l('删除背景图片失败', 'Failed to delete background image'));
    }
  };

  // 处理启用/禁用切换
  const handleEnabledChange = async (checked: boolean) => {
    try {
      await productDashboardUserSettingsService.updateBackgroundSettings(productId, {
        background_image_enabled: checked,
      });
      onEnabledChange(checked);
    } catch (error) {
      console.error('更新失败:', error);
      message.error(l('更新设置失败', 'Failed to update settings'));
    }
  };

  // 处理透明度变化
  const handleOpacityChange = async (value: number) => {
    const opacityValue = value / 100;
    try {
      await productDashboardUserSettingsService.updateBackgroundSettings(productId, {
        background_opacity: opacityValue,
      });
      onOpacityChange(opacityValue);
    } catch (error) {
      console.error('更新失败:', error);
      message.error(l('更新设置失败', 'Failed to update settings'));
    }
  };

  // 处理选择内置图片
  const handlePresetSelect = async (preset: typeof PRESET_BACKGROUNDS[0]) => {
    setSelectedPreset(preset.id);
    try {
      await productDashboardUserSettingsService.updateBackgroundSettings(productId, {
        background_image_url: preset.url,
        background_image_enabled: true,
      });
      onImageChange(preset.url);
      onEnabledChange(true);
      message.success(l(`已选择背景：${preset.name}`, `Selected background: ${localizePresetName(preset.name)}`));
    } catch (error) {
      console.error('设置背景失败:', error);
      message.error(l('设置背景图片失败', 'Failed to set background image'));
      setSelectedPreset(null);
    }
  };

  return (
    <div className="background-image-uploader">
      {/* 启用开关 */}
      <div className="setting-row">
        <div className="setting-info">
          <Text className="setting-name">{l('启用背景图片', 'Enable Background Image')}</Text>
        </div>
        <Switch
          checked={enabled}
          onChange={handleEnabledChange}
          size="small"
          disabled={!imageUrl}
        />
      </div>

      {/* 当前背景预览 */}
      {imageUrl && (
        <div className="current-background">
          <div className="preview-container">
            <img src={imageUrl} alt={l('当前背景', 'Current background')} className="preview-image" />
            <div className="preview-overlay" style={{ opacity: 1 - opacity }}>
              <CheckCircleOutlined />
              <span>{l('当前背景', 'Current')}</span>
            </div>
          </div>
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={handleRemove}
            className="remove-btn"
          >
            {l('删除背景', 'Remove')}
          </Button>
        </div>
      )}

      {/* 透明度设置 */}
      {imageUrl && (
        <div className={`setting-row ${!enabled ? 'disabled' : ''}`}>
          <div className="setting-info">
            <Text className="setting-name">{l('背景透明度', 'Background Opacity')}</Text>
            <Text className="setting-value">{Math.round(opacity * 100)}%</Text>
          </div>
          <div className="setting-slider">
            <Slider
              value={opacity * 100}
              onChange={handleOpacityChange}
              min={0}
              max={100}
              disabled={!enabled}
              tooltip={{ formatter: (v) => `${v}%` }}
            />
          </div>
        </div>
      )}

      {/* 输入模式切换 */}
      <div className="input-mode-tabs">
        <Button
          type={inputMode === 'preset' ? 'primary' : 'default'}
          icon={<AppstoreOutlined />}
          onClick={() => setInputMode('preset')}
          size="small"
        >
          {l('精选图片', 'Gallery')}
        </Button>
        <Button
          type={inputMode === 'upload' ? 'primary' : 'default'}
          icon={<UploadOutlined />}
          onClick={() => setInputMode('upload')}
          size="small"
        >
          {l('上传图片', 'Upload')}
        </Button>
        <Button
          type={inputMode === 'url' ? 'primary' : 'default'}
          icon={<LinkOutlined />}
          onClick={() => setInputMode('url')}
          size="small"
        >
          {l('输入URL', 'Input URL')}
        </Button>
      </div>

      {/* 内置精选图片 */}
      {inputMode === 'preset' && (
        <div className="preset-section">
          <Text type="secondary" className="preset-hint">
            {l('精选高清背景图片，点击即可应用', 'Curated HD backgrounds. Click to apply.')}
          </Text>
          <Row gutter={[12, 12]} className="preset-grid">
            {PRESET_BACKGROUNDS.map((preset) => (
              <Col xs={8} sm={6} key={preset.id}>
                <Tooltip title={`${localizePresetName(preset.name)} (${localizePresetCategory(preset.category)})`}>
                  <div
                    className={`preset-item ${imageUrl === preset.url ? 'selected' : ''} ${selectedPreset === preset.id ? 'loading' : ''}`}
                    onClick={() => handlePresetSelect(preset)}
                  >
                    <img src={preset.thumbnail} alt={localizePresetName(preset.name)} />
                    <div className="preset-overlay">
                      {imageUrl === preset.url && <CheckCircleOutlined />}
                    </div>
                    <span className="preset-name">{localizePresetName(preset.name)}</span>
                  </div>
                </Tooltip>
              </Col>
            ))}
          </Row>
        </div>
      )}

      {/* 上传区域 */}
      {inputMode === 'upload' && (
        <div className="upload-section">
          <Upload.Dragger {...uploadProps} disabled={uploading}>
            {uploading ? (
              <div className="upload-loading">
                <Spin />
                <p>{l('上传中...', 'Uploading...')}</p>
              </div>
            ) : (
              <>
                <p className="ant-upload-drag-icon">
                  <PictureOutlined />
                </p>
                <p className="ant-upload-text">{l('点击或拖拽图片到此处上传', 'Click or drag an image here to upload')}</p>
                <p className="ant-upload-hint">
                  {l('支持 JPEG、PNG、WebP 格式，最大', 'Supports JPEG, PNG, WebP. Max size')} {formatFileSize(MAX_IMAGE_SIZE)}
                </p>
              </>
            )}
          </Upload.Dragger>
        </div>
      )}

      {/* URL输入区域 */}
      {inputMode === 'url' && (
        <div className="url-section">
          <Space.Compact style={{ width: '100%' }}>
            <Input
              placeholder={l('输入图片URL (http:// 或 https://)', 'Enter image URL (http:// or https://)')}
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onPressEnter={handleUrlSubmit}
              disabled={urlLoading}
            />
            <Button
              type="primary"
              onClick={handleUrlSubmit}
              loading={urlLoading}
            >
              {l('确定', 'Apply')}
            </Button>
          </Space.Compact>
          <Text type="secondary" className="url-hint">
            {l('输入外部图片的完整URL地址', 'Enter the full URL of an external image')}
          </Text>
        </div>
      )}
    </div>
  );
};

export default BackgroundImageUploader;
