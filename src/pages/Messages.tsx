import React, { useState, useEffect } from 'react';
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
      message.error('加载消息失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, [page, statusFilter]);

  // 标记消息为已读
  const handleMarkAsRead = async (messageId: number) => {
    try {
      await apiService.markMessageAsRead(messageId);
      message.success('已标记为已读');
      loadMessages();
    } catch (error: any) {
      console.error('Failed to mark message as read:', error);
      message.error(error.response?.data?.error || '标记失败');
    }
  };

  // 标记所有消息为已读
  const handleMarkAllAsRead = async () => {
    try {
      await apiService.markAllMessagesAsRead();
      message.success('所有消息已标记为已读');
      loadMessages();
    } catch (error: any) {
      console.error('Failed to mark all messages as read:', error);
      message.error(error.response?.data?.error || '标记失败');
    }
  };

  // 删除消息
  const handleDeleteMessage = async (messageId: number) => {
    try {
      await apiService.deleteMessage(messageId);
      message.success('消息已删除');
      loadMessages();
    } catch (error: any) {
      console.error('Failed to delete message:', error);
      message.error(error.response?.data?.error || '删除失败');
    }
  };

  // 处理邀请
  const handleInvitation = async (messageId: number, invitationUuid: string, action: 'accept' | 'reject') => {
    try {
      if (action === 'accept') {
        await apiService.acceptInvitation(invitationUuid);
        message.success('邀请已接受');
      } else {
        await apiService.rejectInvitation(invitationUuid);
        message.success('邀请已拒绝');
      }

      // 标记消息为已读
      await apiService.markMessageAsRead(messageId);
      loadMessages();
    } catch (error: any) {
      console.error(`Failed to ${action} invitation:`, error);
      message.error(error.response?.data?.error || `${action === 'accept' ? '接受' : '拒绝'}邀请失败`);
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
              标记已读
            </Button>
          ),
          <Button 
            type="link" 
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => {
              Modal.confirm({
                title: '确认删除',
                content: '确定要删除这条消息吗？',
                onOk: () => handleDeleteMessage(msg.id),
              });
            }}
          >
            删除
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
              {isUnread && <Tag color="red">未读</Tag>}
              {msg.type === 'product_invitation' && <Tag color="blue">产品邀请</Tag>}
              {msg.type === 'system' && <Tag color="orange">系统消息</Tag>}
            </Space>
          }
          description={
            <div>
              <Text>{msg.content}</Text>
              <br />
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {msg.sender ? `来自: ${msg.sender.username}` : '系统消息'} • {new Date(msg.created_at).toLocaleString()}
              </Text>
              {msg.expires_at && (
                <>
                  <br />
                  <Text type="secondary" style={{ fontSize: '12px' }}>
                    <ClockCircleOutlined /> 过期时间: {new Date(msg.expires_at).toLocaleString()}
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
                      title: '确认接受邀请',
                      content: '确定要接受这个产品邀请吗？',
                      onOk: () => handleInvitation(msg.id, invitationUuid, 'accept'),
                    });
                  }}
                >
                  接受邀请
                </Button>
                <Button
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => {
                    Modal.confirm({
                      title: '确认拒绝邀请',
                      content: '确定要拒绝这个产品邀请吗？',
                      onOk: () => handleInvitation(msg.id, invitationUuid, 'reject'),
                    });
                  }}
                >
                  拒绝邀请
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
            <Title level={4} style={{ margin: 0 }}>站内消息</Title>
          </Space>
        }
        extra={
          <Space>
            <Button 
              type="link"
              onClick={() => setStatusFilter(statusFilter === 'unread' ? '' : 'unread')}
            >
              {statusFilter === 'unread' ? '显示全部' : '只看未读'}
            </Button>
            <Button 
              type="primary"
              onClick={handleMarkAllAsRead}
              disabled={messages.length === 0}
            >
              全部标记已读
            </Button>
          </Space>
        }
      >
        <Spin spinning={loading}>
          {messages.length === 0 ? (
            <Empty 
              description="暂无消息"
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
                    `第 ${range[0]}-${range[1]} 条，共 ${total} 条消息`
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
