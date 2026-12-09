import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  List,
  Button,
  message,
  Tag,
  Space,
  Avatar,
  Typography,
  Modal,
  Pagination,
  Empty,
  Spin,
  Divider
} from 'antd';
import {
  MailOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  UserOutlined,
  TeamOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined
} from '@ant-design/icons';
import { apiService } from '../services/api';
import { Message } from '../types/team';
import './Messages.css';

const { Text, Title } = Typography;

const Messages: React.FC = () => {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string>('');

  // 加载消息列表
  const loadMessages = async () => {
    setLoading(true);
    try {
      const response = await apiService.getUserMessages(page, pageSize, statusFilter);
      setMessages(response.messages || []);
      setTotal(response.total || 0);
    } catch (error) {
      console.error('Failed to load messages:', error);
      message.error(t('messages.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, [page, statusFilter]);

  // 切换筛选时回到第一页。否则停在第 2 页再切到「只看未读」，
  // 未读不足两页时服务端返回空列表，页面会显示「没有消息」。
  const toggleStatusFilter = () => {
    setPage(1);
    setStatusFilter(statusFilter === 'unread' ? '' : 'unread');
  };

  // 标记消息为已读
  const handleMarkAsRead = async (messageId: number) => {
    try {
      await apiService.markMessageAsRead(messageId);
      message.success(t('messages.markSuccess'));
      loadMessages();
    } catch (error: any) {
      console.error('Failed to mark message as read:', error);
      message.error(error.response?.data?.error || t('messages.markFailed'));
    }
  };

  // 标记所有消息为已读
  const handleMarkAllAsRead = async () => {
    try {
      await apiService.markAllMessagesAsRead();
      message.success(t('messages.markAllSuccess'));
      loadMessages();
    } catch (error: any) {
      console.error('Failed to mark all messages as read:', error);
      message.error(error.response?.data?.error || t('messages.markFailed'));
    }
  };

  // 删除消息
  const handleDeleteMessage = async (messageId: number) => {
    try {
      await apiService.deleteMessage(messageId);
      message.success(t('messages.deleteSuccess'));
      loadMessages();
    } catch (error: any) {
      console.error('Failed to delete message:', error);
      message.error(error.response?.data?.error || t('messages.deleteFailed'));
    }
  };

  // 处理邀请
  const handleInvitation = async (messageId: number, invitationUuid: string, action: 'accept' | 'reject') => {
    try {
      if (action === 'accept') {
        await apiService.acceptInvitation(invitationUuid);
        message.success(t('messages.invitationAccepted'));
      } else {
        await apiService.rejectInvitation(invitationUuid);
        message.success(t('messages.invitationRejected'));
      }

      // 标记消息为已读
      await apiService.markMessageAsRead(messageId);
      loadMessages();
    } catch (error: any) {
      console.error(`Failed to ${action} invitation:`, error);
      message.error(error.response?.data?.error || t(action === 'accept' ? 'messages.acceptFailed' : 'messages.rejectFailed'));
    }
  };

  // 从消息的extra_data中获取邀请UUID
  const getInvitationUuidFromMessage = (msg: Message): string | null => {
    try {
      if (msg.extra_data) {
        const extraData = JSON.parse(msg.extra_data);
        return extraData.invitation_uuid || null;
      }
      return null;
    } catch (error) {
      console.error('Failed to parse extra_data:', error);
      return null;
    }
  };

  // 渲染消息内容
  const renderMessageContent = (msg: Message) => {
    const isUnread = msg.status === 'unread';
    const isInvitation = msg.type === 'product_invitation';

    return (
      <List.Item
        key={msg.id}
        className={`message-item ${isUnread ? 'unread' : 'read'}`}
        actions={[
          isUnread && (
            <Button 
              type="link" 
              size="small"
              icon={<CheckOutlined />}
              onClick={() => handleMarkAsRead(msg.id)}
            >
              {t('messages.markAsRead')}
            </Button>
          ),
          <Button 
            type="link" 
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => {
              Modal.confirm({
                title: t('messages.confirmDelete'),
                content: t('messages.confirmDeleteContent'),
                onOk: () => handleDeleteMessage(msg.id),
              });
            }}
          >
            {t('messages.delete')}
          </Button>
        ].filter(Boolean)}
      >
        <List.Item.Meta
          avatar={
            <Avatar 
              size="large"
              src={msg.sender?.avatar} 
              icon={msg.sender ? <UserOutlined /> : <TeamOutlined />}
            />
          }
          title={
            <Space>
              <Text strong={isUnread}>{msg.title}</Text>
              {isUnread && <Tag color="red">{t('messages.unread')}</Tag>}
              {msg.type === 'product_invitation' && <Tag color="blue">{t('messages.productInvitation')}</Tag>}
              {msg.type === 'system' && <Tag color="orange">{t('messages.systemMessage')}</Tag>}
            </Space>
          }
          description={
            <div>
              <Text>{msg.content}</Text>
              <br />
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {msg.sender ? `${t('messages.from')}: ${msg.sender.username}` : t('messages.systemMessage')} • {new Date(msg.created_at).toLocaleString()}
              </Text>
              {msg.expires_at && (
                <>
                  <br />
                  <Text type="secondary" style={{ fontSize: '12px' }}>
                    <ClockCircleOutlined /> {t('messages.expiresAt')}: {new Date(msg.expires_at).toLocaleString()}
                  </Text>
                </>
              )}
            </div>
          }
        />
        
        {/* 邀请操作按钮 */}
        {isInvitation && msg.related_id && msg.status === 'unread' && (() => {
          const invitationUuid = getInvitationUuidFromMessage(msg);
          return invitationUuid ? (
            <div className="invitation-actions">
              <Divider />
              <Space>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  onClick={() => {
                    Modal.confirm({
                      title: t('messages.confirmAccept'),
                      content: t('messages.confirmAcceptContent'),
                      onOk: () => handleInvitation(msg.id, invitationUuid, 'accept'),
                    });
                  }}
                >
                  {t('messages.acceptInvitation')}
                </Button>
                <Button
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => {
                    Modal.confirm({
                      title: t('messages.confirmReject'),
                      content: t('messages.confirmRejectContent'),
                      onOk: () => handleInvitation(msg.id, invitationUuid, 'reject'),
                    });
                  }}
                >
                  {t('messages.rejectInvitation')}
                </Button>
              </Space>
            </div>
          ) : null;
        })()}
      </List.Item>
    );
  };

  return (
    <div className="messages-page">
      <Card 
        title={
          <Space>
            <MailOutlined />
            <Title level={4} style={{ margin: 0 }}>{t('messages.title')}</Title>
          </Space>
        }
        extra={
          <Space>
            <Button
              type="link"
              onClick={toggleStatusFilter}
            >
              {statusFilter === 'unread' ? t('messages.showAll') : t('messages.showUnread')}
            </Button>
            <Button 
              type="primary"
              onClick={handleMarkAllAsRead}
              disabled={messages.length === 0}
            >
              {t('messages.markAllAsRead')}
            </Button>
          </Space>
        }
      >
        <Spin spinning={loading}>
          {messages.length === 0 ? (
            <Empty 
              description={t('messages.noMessages')}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <>
              <List
                dataSource={messages}
                renderItem={renderMessageContent}
                className="messages-list"
              />
              
              <div className="messages-pagination">
                <Pagination
                  current={page}
                  total={total}
                  pageSize={pageSize}
                  onChange={setPage}
                  showSizeChanger={false}
                  showQuickJumper
                  showTotal={(total, range) => 
                    t('messages.paginationTotal', { start: range[0], end: range[1], total })
                  }
                />
              </div>
            </>
          )}
        </Spin>
      </Card>
    </div>
  );
};

export default Messages;
