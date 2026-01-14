import React, { useState, useCallback } from 'react';
import { Upload, Input, Switch, Slider, Button, message, Space, Spin, Typography, Row, Col, Tooltip } from 'antd';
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

// 内置精美背景图片列表 (使用 Unsplash 免费图片)
const PRESET_BACKGROUNDS = [
  // 渐变类
  {
    id: 'gradient-purple',
    name: '紫色渐变',
    url: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=200&q=60',
    category: '渐变',
  },
  {
    id: 'gradient-blue',
    name: '蓝色星空',
    url: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=200&q=60',
    category: '渐变',
  },
  {
    id: 'gradient-sunset',
    name: '日落渐变',
    url: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=200&q=60',
    category: '渐变',
  },
  {
    id: 'gradient-pink',
    name: '粉色梦幻',
    url: 'https://images.unsplash.com/photo-1557683311-eac922347aa1?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557683311-eac922347aa1?w=200&q=60',
    category: '渐变',
  },
  {
    id: 'gradient-orange',
    name: '橙色暖阳',
    url: 'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=200&q=60',
    category: '渐变',
  },
  {
    id: 'gradient-green',
    name: '绿色清新',
    url: 'https://images.unsplash.com/photo-1557682260-96773eb01377?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682260-96773eb01377?w=200&q=60',
    category: '渐变',
  },
  // 科技类
  {
    id: 'tech-dark',
    name: '科技深蓝',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=200&q=60',
    category: '科技',
  },
  {
    id: 'tech-circuit',
    name: '电路板',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&q=60',
    category: '科技',
  },
  {
    id: 'tech-network',
    name: '网络节点',
    url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=200&q=60',
    category: '科技',
  },
  {
    id: 'tech-data',
    name: '数据流',
    url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=200&q=60',
    category: '科技',
  },
  {
    id: 'tech-server',
    name: '服务器机房',
    url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=200&q=60',
    category: '科技',
  },
  // 抽象类
  {
    id: 'abstract-wave',
    name: '抽象波浪',
    url: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=200&q=60',
    category: '抽象',
  },
  {
    id: 'abstract-lines',
    name: '流光线条',
    url: 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?w=200&q=60',
    category: '抽象',
  },
  {
    id: 'abstract-geometric',
    name: '几何图形',
    url: 'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=200&q=60',
    category: '抽象',
  },
  {
    id: 'abstract-smoke',
    name: '烟雾缭绕',
    url: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=200&q=60',
    category: '抽象',
  },
  {
    id: 'abstract-liquid',
    name: '液态金属',
    url: 'https://images.unsplash.com/photo-1567095761054-7a02e69e5c43?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1567095761054-7a02e69e5c43?w=200&q=60',
    category: '抽象',
  },
  {
    id: 'abstract-marble',
    name: '大理石纹',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&q=60',
    category: '抽象',
  },
  // 自然类
  {
    id: 'nature-mountain',
    name: '山峦云海',
    url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=200&q=60',
    category: '自然',
  },
  {
    id: 'nature-aurora',
    name: '极光',
    url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=200&q=60',
    category: '自然',
  },
  {
    id: 'nature-ocean',
    name: '深海蓝',
    url: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=200&q=60',
    category: '自然',
  },
  {
    id: 'nature-forest',
    name: '森林迷雾',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=200&q=60',
    category: '自然',
  },
  {
    id: 'nature-stars',
    name: '星空璀璨',
    url: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=200&q=60',
    category: '自然',
  },
  {
    id: 'nature-waterfall',
    name: '瀑布飞流',
    url: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?w=200&q=60',
    category: '自然',
  },
  // 城市类
  {
    id: 'city-night',
    name: '城市夜景',
    url: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=200&q=60',
    category: '城市',
  },
  {
    id: 'city-skyline',
    name: '天际线',
    url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=200&q=60',
    category: '城市',
  },
  {
    id: 'city-lights',
    name: '霓虹灯火',
    url: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=200&q=60',
    category: '城市',
  },
  {
    id: 'city-rain',
    name: '雨夜街道',
    url: 'https://images.unsplash.com/photo-1428592953211-077101b2021b?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1428592953211-077101b2021b?w=200&q=60',
    category: '城市',
  },
  // 宇宙类
  {
    id: 'space-galaxy',
    name: '银河星系',
    url: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=200&q=60',
    category: '宇宙',
  },
  {
    id: 'space-nebula',
    name: '星云',
    url: 'https://images.unsplash.com/photo-1464802686167-b939a6910659?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1464802686167-b939a6910659?w=200&q=60',
    category: '宇宙',
  },
  {
    id: 'space-earth',
    name: '地球',
    url: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=200&q=60',
    category: '宇宙',
  },
  {
    id: 'space-moon',
    name: '月球表面',
    url: 'https://images.unsplash.com/photo-1522030299830-16b8d3d049fe?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1522030299830-16b8d3d049fe?w=200&q=60',
    category: '宇宙',
  },
  {
    id: 'space-milkyway',
    name: '银河拱桥',
    url: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=200&q=60',
    category: '宇宙',
  },
  // 纹理类
  {
    id: 'texture-dark',
    name: '深色纹理',
    url: 'https://images.unsplash.com/photo-1557682257-2f9c37a3a5f3?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1557682257-2f9c37a3a5f3?w=200&q=60',
    category: '纹理',
  },
  {
    id: 'texture-concrete',
    name: '水泥质感',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&q=60',
    category: '纹理',
  },
  {
    id: 'texture-wood',
    name: '木纹',
    url: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=200&q=60',
    category: '纹理',
  },
  {
    id: 'texture-metal',
    name: '金属拉丝',
    url: 'https://images.unsplash.com/photo-1553949345-eb786bb3f7ba?w=1920&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1553949345-eb786bb3f7ba?w=200&q=60',
    category: '纹理',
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
      message.success('背景图片上传成功');
    } catch (error) {
      console.error('上传失败:', error);
      message.error('图片上传失败，请重试');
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
      message.warning('请输入图片URL');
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
      message.success('背景图片设置成功');
    } catch (error) {
      console.error('设置URL失败:', error);
      message.error('设置背景图片失败');
    } finally {
      setUrlLoading(false);
    }
  };

  // 处理删除背景图片
  const handleRemove = async () => {
    try {
      await productDashboardUserSettingsService.deleteBackgroundImage(productId);
      onRemove();
      message.success('背景图片已删除');
    } catch (error) {
      console.error('删除失败:', error);
      message.error('删除背景图片失败');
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
      message.error('更新设置失败');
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
      message.error('更新设置失败');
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
      message.success(`已选择背景：${preset.name}`);
    } catch (error) {
      console.error('设置背景失败:', error);
      message.error('设置背景图片失败');
      setSelectedPreset(null);
    }
  };

  return (
    <div className="background-image-uploader">
      {/* 启用开关 */}
      <div className="setting-row">
        <div className="setting-info">
          <Text className="setting-name">启用背景图片</Text>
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
            <img src={imageUrl} alt="当前背景" className="preview-image" />
            <div className="preview-overlay" style={{ opacity: 1 - opacity }}>
              <CheckCircleOutlined />
              <span>当前背景</span>
            </div>
          </div>
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={handleRemove}
            className="remove-btn"
          >
            删除背景
          </Button>
        </div>
      )}

      {/* 透明度设置 */}
      {imageUrl && (
        <div className={`setting-row ${!enabled ? 'disabled' : ''}`}>
          <div className="setting-info">
            <Text className="setting-name">背景透明度</Text>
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
          精选图片
        </Button>
        <Button
          type={inputMode === 'upload' ? 'primary' : 'default'}
          icon={<UploadOutlined />}
          onClick={() => setInputMode('upload')}
          size="small"
        >
          上传图片
        </Button>
        <Button
          type={inputMode === 'url' ? 'primary' : 'default'}
          icon={<LinkOutlined />}
          onClick={() => setInputMode('url')}
          size="small"
        >
          输入URL
        </Button>
      </div>

      {/* 内置精选图片 */}
      {inputMode === 'preset' && (
        <div className="preset-section">
          <Text type="secondary" className="preset-hint">
            精选高清背景图片，点击即可应用
          </Text>
          <Row gutter={[12, 12]} className="preset-grid">
            {PRESET_BACKGROUNDS.map((preset) => (
              <Col xs={8} sm={6} key={preset.id}>
                <Tooltip title={`${preset.name} (${preset.category})`}>
                  <div
                    className={`preset-item ${imageUrl === preset.url ? 'selected' : ''} ${selectedPreset === preset.id ? 'loading' : ''}`}
                    onClick={() => handlePresetSelect(preset)}
                  >
                    <img src={preset.thumbnail} alt={preset.name} />
                    <div className="preset-overlay">
                      {imageUrl === preset.url && <CheckCircleOutlined />}
                    </div>
                    <span className="preset-name">{preset.name}</span>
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
                <p>上传中...</p>
              </div>
            ) : (
              <>
                <p className="ant-upload-drag-icon">
                  <PictureOutlined />
                </p>
                <p className="ant-upload-text">点击或拖拽图片到此处上传</p>
                <p className="ant-upload-hint">
                  支持 JPEG、PNG、WebP 格式，最大 {formatFileSize(MAX_IMAGE_SIZE)}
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
              placeholder="输入图片URL (http:// 或 https://)"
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
              确定
            </Button>
          </Space.Compact>
          <Text type="secondary" className="url-hint">
            输入外部图片的完整URL地址
          </Text>
        </div>
      )}
    </div>
  );
};

export default BackgroundImageUploader;
