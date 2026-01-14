import React, { useState } from 'react';
import { Card, Row, Col, Typography, Space, Input, Tabs, Empty, Tooltip, Button, Modal, message, Tag, Divider } from 'antd';
import { CheckOutlined, SearchOutlined, StarOutlined, StarFilled, EyeOutlined, RocketOutlined, CloudOutlined, BorderOutlined, CopyOutlined, PlusOutlined, EditOutlined, DeleteOutlined, ExportOutlined, ImportOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useTheme } from '../../hooks/useTheme';
import { THEME_CATEGORIES, ThemeCategory, ThemeConfig } from '../../contexts/ThemeContext';
import { ThemeEditor } from '../ThemeEditor';
import './ThemeSelector.css';

const { Title, Text } = Typography;

interface ThemeSelectorProps {
  onThemeChange?: (themeId: string) => void;
  showTitle?: boolean;
  compact?: boolean;
  showSearch?: boolean;
  showCategories?: boolean;
  showFavorites?: boolean;
}

// 分类图标映射
const categoryIcons: Record<string, React.ReactNode> = {
  'RocketOutlined': <RocketOutlined />,
  'CloudOutlined': <CloudOutlined />,
  'BorderOutlined': <BorderOutlined />,
  'StarOutlined': <StarOutlined />,
};

const ThemeSelector: React.FC<ThemeSelectorProps> = ({
  onThemeChange,
  showTitle = true,
  compact = false,
  showSearch = true,
  showCategories = true,
  showFavorites = true
}) => {
  const { 
    currentTheme, 
    availableThemes, 
    switchTheme,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    getFilteredThemes,
    favorites,
    toggleFavorite,
    startPreview,
    isPreviewMode,
    previewTheme,
    customThemes,
    createCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    cloneTheme,
    exportTheme,
    importTheme
  } = useTheme();

  // 检测操作系统
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;

  // 编辑器状态
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTheme, setEditingTheme] = useState<ThemeConfig | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importJson, setImportJson] = useState('');

  const handleThemeSelect = (themeId: string) => {
    switchTheme(themeId);
    onThemeChange?.(themeId);
  };

  // 打开创建主题编辑器
  const handleCreateTheme = () => {
    setEditingTheme(undefined);
    setEditorVisible(true);
  };

  // 打开编辑主题编辑器
  const handleEditTheme = (theme: ThemeConfig) => {
    setEditingTheme(theme);
    setEditorVisible(true);
  };

  // 克隆主题
  const handleCloneTheme = (themeId: string) => {
    const cloned = cloneTheme(themeId);
    if (cloned) {
      message.success('主题克隆成功');
    } else {
      message.error('主题克隆失败');
    }
  };

  // 删除主题
  const handleDeleteTheme = (themeId: string) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个自定义主题吗？此操作不可恢复。',
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        if (deleteCustomTheme(themeId)) {
          message.success('主题已删除');
        } else {
          message.error('删除失败');
        }
      }
    });
  };

  // 导出主题
  const handleExportTheme = (themeId: string) => {
    const json = exportTheme(themeId);
    if (json) {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `theme-${themeId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      message.success('主题导出成功');
    } else {
      message.error('导出失败');
    }
  };

  // 导入主题
  const handleImportTheme = () => {
    const result = importTheme(importJson);
    if (result.success) {
      message.success('主题导入成功');
      setImportModalVisible(false);
      setImportJson('');
    } else {
      message.error(result.error || '导入失败');
    }
  };

  // 保存主题
  const handleSaveTheme = (theme: Partial<ThemeConfig>) => {
    if (editingTheme) {
      // 更新现有主题
      if (updateCustomTheme(editingTheme.id, theme)) {
        message.success('主题更新成功');
      } else {
        message.error('更新失败');
      }
    } else {
      // 创建新主题
      const newTheme = createCustomTheme(theme);
      if (newTheme) {
        message.success('主题创建成功');
      } else {
        message.error('创建失败');
      }
    }
    setEditorVisible(false);
    setEditingTheme(undefined);
  };

  const filteredThemes = getFilteredThemes();
  const favoriteThemes = [...availableThemes, ...customThemes].filter(t => favorites.includes(t.id));

  // 分类标签项
  const categoryItems = [
    { key: 'all', label: '全部' },
    ...THEME_CATEGORIES.map(cat => ({
      key: cat.id,
      label: (
        <Space size={4}>
          {categoryIcons[cat.icon]}
          <span>{cat.displayName}</span>
        </Space>
      )
    }))
  ];

  const renderThemeCard = (theme: ThemeConfig, showPreviewButton = true) => {
    const isSelected = currentTheme.id === theme.id;
    const isPreviewing = isPreviewMode && previewTheme?.id === theme.id;
    const isFavorite = favorites.includes(theme.id);
    const isCustom = theme.isCustom === true;

    return (
      <Col xs={24} sm={12} md={8} key={theme.id}>
        <Card
          className={`theme-option-card ${isSelected ? 'selected' : ''} ${isPreviewing ? 'previewing' : ''} ${isCustom ? 'custom-theme' : ''}`}
          hoverable
          onClick={() => handleThemeSelect(theme.id)}
          cover={
            <div 
              className="theme-preview"
              style={{
                background: theme.colors.backgroundGradient,
                position: 'relative'
              }}
            >
              {/* 预览内容 */}
              <div className="preview-content">
                <div 
                  className="preview-card"
                  style={{
                    background: theme.colors.cardGradient,
                    borderRadius: theme.styles.borderRadius,
                    boxShadow: theme.styles.cardShadow
                  }}
                >
                  <div className="preview-metric">
                    <div 
                      className="preview-value"
                      style={{ color: theme.colors.textPrimary }}
                    >
                      128
                    </div>
                    <div 
                      className="preview-label"
                      style={{ color: theme.colors.textSecondary }}
                    >
                      指标示例
                    </div>
                  </div>
                </div>
                
                <div className="preview-charts">
                  <div 
                    className="preview-chart-bar"
                    style={{ backgroundColor: theme.colors.chart.primary }}
                  />
                  <div 
                    className="preview-chart-bar"
                    style={{ backgroundColor: theme.colors.chart.secondary }}
                  />
                  <div 
                    className="preview-chart-bar"
                    style={{ backgroundColor: theme.colors.chart.success }}
                  />
                </div>
              </div>
              
              {/* 自定义主题标识 */}
              {isCustom && (
                <div className="custom-badge">自定义</div>
              )}
              
              {/* 操作按钮 */}
              <div className="theme-actions">
                {showFavorites && (
                  <Tooltip title={isFavorite ? '取消收藏' : '收藏'}>
                    <Button
                      type="text"
                      size="small"
                      icon={isFavorite ? <StarFilled style={{ color: '#faad14' }} /> : <StarOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(theme.id);
                      }}
                      className="action-btn favorite-btn"
                    />
                  </Tooltip>
                )}
                {showPreviewButton && !isSelected && (
                  <Tooltip title="预览">
                    <Button
                      type="text"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        startPreview(theme.id);
                      }}
                      className="action-btn preview-btn"
                    />
                  </Tooltip>
                )}
                <Tooltip title="克隆">
                  <Button
                    type="text"
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCloneTheme(theme.id);
                    }}
                    className="action-btn clone-btn"
                  />
                </Tooltip>
                <Tooltip title="导出">
                  <Button
                    type="text"
                    size="small"
                    icon={<ExportOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportTheme(theme.id);
                    }}
                    className="action-btn export-btn"
                  />
                </Tooltip>
                {isCustom && (
                  <>
                    <Tooltip title="编辑">
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditTheme(theme);
                        }}
                        className="action-btn edit-btn"
                      />
                    </Tooltip>
                    <Tooltip title="删除">
                      <Button
                        type="text"
                        size="small"
                        icon={<DeleteOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTheme(theme.id);
                        }}
                        className="action-btn delete-btn"
                      />
                    </Tooltip>
                  </>
                )}
              </div>
              
              {/* 选中标识 */}
              {isSelected && (
                <div className="selected-indicator">
                  <CheckOutlined />
                </div>
              )}
              
              {/* 预览中标识 */}
              {isPreviewing && !isSelected && (
                <div className="previewing-indicator">
                  <EyeOutlined />
                </div>
              )}
            </div>
          }
        >
          <Card.Meta
            title={
              <Space>
                <span>{theme.displayName}</span>
                {isSelected && (
                  <CheckOutlined style={{ color: '#52c41a' }} />
                )}
                {isFavorite && (
                  <StarFilled style={{ color: '#faad14', fontSize: 12 }} />
                )}
              </Space>
            }
            description={
              <div className="theme-card-desc">
                <Text type="secondary" ellipsis={{ tooltip: theme.description }}>
                  {theme.description}
                </Text>
              </div>
            }
          />
        </Card>
      </Col>
    );
  };

  return (
    <div className={`theme-selector ${compact ? 'compact' : ''}`}>
      {showTitle && (
        <div className="theme-selector-header">
          <Title level={4}>选择主题</Title>
          <Text type="secondary">选择您喜欢的监控大屏主题风格</Text>
        </div>
      )}
      
      {/* 工具栏 */}
      <div className="theme-toolbar">
        {/* 搜索框 */}
        {showSearch && (
          <div className="theme-search">
            <Input
              placeholder="搜索主题名称或描述..."
              prefix={<SearchOutlined />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              allowClear
            />
          </div>
        )}
        
        {/* 操作按钮 */}
        <div className="theme-toolbar-actions">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreateTheme}
          >
            创建主题
          </Button>
          <Button
            icon={<ImportOutlined />}
            onClick={() => setImportModalVisible(true)}
          >
            导入
          </Button>
        </div>
      </div>
      
      {/* 收藏区域 */}
      {showFavorites && favoriteThemes.length > 0 && !searchQuery && selectedCategory === 'all' && (
        <div className="favorites-section">
          <div className="section-title">
            <StarFilled style={{ color: '#faad14' }} />
            <span>我的收藏</span>
          </div>
          <Row gutter={[16, 16]} className="theme-options">
            {favoriteThemes.map((theme) => renderThemeCard(theme, false))}
          </Row>
        </div>
      )}
      

      
      {/* 自定义主题区域 */}
      {customThemes.length > 0 && !searchQuery && selectedCategory === 'all' && (
        <div className="custom-themes-section">
          <div className="section-title">
            <EditOutlined style={{ color: '#1890ff' }} />
            <span>我的自定义主题</span>
          </div>
          <Row gutter={[16, 16]} className="theme-options">
            {customThemes.map((theme) => renderThemeCard(theme))}
          </Row>
        </div>
      )}
      
      {/* 分类标签 */}
      {showCategories && (
        <Tabs
          activeKey={selectedCategory}
          onChange={(key) => setSelectedCategory(key as ThemeCategory | 'all')}
          items={categoryItems}
          className="category-tabs"
        />
      )}
      
      {/* 主题列表 */}
      {filteredThemes.length > 0 ? (
        <Row gutter={[16, 16]} className="theme-options">
          {filteredThemes.map((theme) => renderThemeCard(theme))}
        </Row>
      ) : (
        <Empty 
          description={searchQuery ? '没有找到匹配的主题' : '该分类下暂无主题'} 
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      )}
      
      {!compact && (
        <div className="theme-selector-footer">
          <Text type="secondary">
            主题设置会自动保存，下次访问时会记住您的选择
          </Text>
          
          {/* 快捷键提示 */}
          <div className="keyboard-shortcuts-hint">
            <Divider orientation="left" plain>
              <Space size={4}>
                <ThunderboltOutlined />
                <span>快捷键</span>
              </Space>
            </Divider>
            <div className="shortcuts-list">
              <Tag>{isMac ? '⌘' : 'Ctrl'}+Shift+T</Tag>
              <Text type="secondary">打开主题选择器</Text>
              <Tag>1-9</Tag>
              <Text type="secondary">快速切换主题</Text>
              <Tag>←/→</Tag>
              <Text type="secondary">切换上/下一个主题</Text>
              <Tag>Esc</Tag>
              <Text type="secondary">关闭选择器</Text>
            </div>
          </div>
        </div>
      )}
      
      {/* 主题编辑器弹窗 */}
      <Modal
        open={editorVisible}
        onCancel={() => {
          setEditorVisible(false);
          setEditingTheme(undefined);
        }}
        footer={null}
        width={640}
        destroyOnClose
        className="theme-editor-modal"
      >
        <ThemeEditor
          initialTheme={editingTheme}
          onSave={handleSaveTheme}
          onCancel={() => {
            setEditorVisible(false);
            setEditingTheme(undefined);
          }}
        />
      </Modal>
      
      {/* 导入主题弹窗 */}
      <Modal
        title="导入主题"
        open={importModalVisible}
        onCancel={() => {
          setImportModalVisible(false);
          setImportJson('');
        }}
        onOk={handleImportTheme}
        okText="导入"
        cancelText="取消"
      >
        <div className="import-modal-content">
          <Text type="secondary" style={{ marginBottom: 12, display: 'block' }}>
            粘贴主题 JSON 配置文件内容：
          </Text>
          <Input.TextArea
            rows={10}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='{"version": "1.0", "theme": {...}}'
          />
        </div>
      </Modal>
    </div>
  );
};

export default ThemeSelector;
