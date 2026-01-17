import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  message,
  Popconfirm,
  Tag,
  Space,
  Avatar
} from 'antd';
import { 
  UserAddOutlined, 
  DeleteOutlined, 
  MailOutlined,
  UserOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import { apiService } from '../services/api';
import { ProductMember, ProductInvitation, InviteMemberFormData } from '../types/team';
import './TeamManagement.css';

const { Option } = Select;

const TeamManagement: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id || '0');

  const [members, setMembers] = useState<ProductMember[]>([]);
  const [invitations, setInvitations] = useState<ProductInvitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [form] = Form.useForm();

  // 加载数据
  const loadData = async () => {
    setLoading(true);
    try {
      const [membersResponse, invitationsResponse] = await Promise.all([
        apiService.getProductMembers(productId),
        apiService.getProductInvitations(productId)
      ]);
      setMembers(membersResponse.members || []);
      setInvitations(invitationsResponse.invitations || []);
    } catch (error) {
      console.error('Failed to load team data:', error);
      message.error(t('team.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId) {
      loadData();
    }
  }, [productId]);

  // 邀请成员
  const handleInviteMember = async (values: InviteMemberFormData) => {
    try {
      await apiService.inviteProductMember(
        productId,
        values.inviteeEmail,
        values.role,
        values.message
      );
      message.success(t('team.inviteSuccess'));
      setInviteModalVisible(false);
      form.resetFields();
      loadData();
    } catch (error: any) {
      console.error('Failed to invite member:', error);
      message.error(error.response?.data?.error || t('teamManagement.inviteFailed'));
    }
  };

  // 移除成员
  const handleRemoveMember = async (memberId: number) => {
    try {
      await apiService.removeProductMember(productId, memberId);
      message.success(t('team.removeSuccess'));
      loadData();
    } catch (error: any) {
      console.error('Failed to remove member:', error);
      message.error(error.response?.data?.error || t('teamManagement.removeFailed'));
    }
  };

  // 取消邀请
  const handleCancelInvitation = async (invitationId: number) => {
    try {
      await apiService.cancelInvitation(invitationId);
      message.success(t('team.cancelInviteSuccess'));
      loadData();
    } catch (error: any) {
      console.error('Failed to cancel invitation:', error);
      message.error(error.response?.data?.error || t('teamManagement.cancelFailed'));
    }
  };

  // 成员表格列定义
  const memberColumns = [
    {
      title: t('teamManagement.user'),
      dataIndex: 'user',
      key: 'user',
      render: (user: any) => (
        <Space>
          <Avatar 
            size="small" 
            src={user.avatar} 
            icon={<UserOutlined />}
          />
          <div>
            <div>{user.username}</div>
            <div style={{ fontSize: '12px', color: '#666' }}>{user.email}</div>
          </div>
        </Space>
      ),
    },
    {
      title: t('teamManagement.role'),
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => {
        const roleConfig = {
          owner: { color: 'red', text: t('teamManagement.roles.owner') },
          admin: { color: 'orange', text: t('teamManagement.roles.admin') },
          member: { color: 'blue', text: t('teamManagement.roles.member') }
        };
        const config = roleConfig[role as keyof typeof roleConfig] || { color: 'default', text: role };
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: t('teamManagement.joinTime'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: t('teamManagement.actions'),
      key: 'action',
      render: (_: any, record: ProductMember) => (
        record.role !== 'owner' ? (
          <Popconfirm
            title={t('teamManagement.confirmRemove')}
            onConfirm={() => handleRemoveMember(record.id)}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
          >
            <Button 
              type="link" 
              danger 
              icon={<DeleteOutlined />}
              size="small"
            >
              {t('teamManagement.remove')}
            </Button>
          </Popconfirm>
        ) : null
      ),
    },
  ];

  // 邀请表格列定义
  const invitationColumns = [
    {
      title: t('teamManagement.inviteEmail'),
      dataIndex: 'invitee_email',
      key: 'invitee_email',
      render: (email: string) => (
        <Space>
          <MailOutlined />
          {email}
        </Space>
      ),
    },
    {
      title: t('teamManagement.role'),
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => {
        const roleConfig = {
          admin: { color: 'orange', text: t('teamManagement.roles.admin') },
          member: { color: 'blue', text: t('teamManagement.roles.member') }
        };
        const config = roleConfig[role as keyof typeof roleConfig] || { color: 'default', text: role };
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: t('teamManagement.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusConfig = {
          pending: { color: 'processing', icon: <ClockCircleOutlined />, text: t('teamManagement.invitationStatus.pending') },
          accepted: { color: 'success', icon: <CheckCircleOutlined />, text: t('teamManagement.invitationStatus.accepted') },
          rejected: { color: 'error', icon: <CloseCircleOutlined />, text: t('teamManagement.invitationStatus.rejected') },
          expired: { color: 'default', icon: <ExclamationCircleOutlined />, text: t('teamManagement.invitationStatus.expired') },
          canceled: { color: 'default', icon: <CloseCircleOutlined />, text: t('teamManagement.invitationStatus.canceled') }
        };
        const config = statusConfig[status as keyof typeof statusConfig] || { color: 'default', icon: null, text: status };
        return (
          <Tag color={config.color} icon={config.icon}>
            {config.text}
          </Tag>
        );
      },
    },
    {
      title: t('teamManagement.inviteTime'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: t('teamManagement.expiryTime'),
      dataIndex: 'expires_at',
      key: 'expires_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: t('teamManagement.actions'),
      key: 'action',
      render: (_: any, record: ProductInvitation) => (
        record.status === 'pending' ? (
          <Popconfirm
            title={t('teamManagement.confirmCancel')}
            onConfirm={() => handleCancelInvitation(record.id)}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
          >
            <Button 
              type="link" 
              danger 
              size="small"
            >
              {t('teamManagement.cancelInvite')}
            </Button>
          </Popconfirm>
        ) : null
      ),
    },
  ];

  return (
    <div className="team-management">
      <Card 
        title={t('teamManagement.pageTitle')} 
        extra={
          <Button 
            type="primary" 
            icon={<UserAddOutlined />}
            onClick={() => setInviteModalVisible(true)}
          >
            {t('teamManagement.inviteMember')}
          </Button>
        }
      >
        <div className="team-section">
          <h3>{t('teamManagement.currentMembers')}</h3>
          <Table
            columns={memberColumns}
            dataSource={members}
            rowKey="id"
            loading={loading}
            pagination={false}
            size="middle"
          />
        </div>

        <div className="team-section">
          <h3>{t('teamManagement.invitationRecords')}</h3>
          <Table
            columns={invitationColumns}
            dataSource={invitations}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
            size="middle"
          />
        </div>
      </Card>

      {/* 邀请成员模态框 */}
      <Modal
        title={t('teamManagement.inviteNewMember')}
        open={inviteModalVisible}
        onCancel={() => {
          setInviteModalVisible(false);
          form.resetFields();
        }}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleInviteMember}
        >
          <Form.Item
            name="inviteeEmail"
            label={t('teamManagement.emailAddress')}
            rules={[
              { required: true, message: t('teamManagement.emailRequired') },
              { type: 'email', message: t('teamManagement.emailInvalid') }
            ]}
          >
            <Input placeholder={t('teamManagement.emailPlaceholder')} />
          </Form.Item>

          <Form.Item
            name="role"
            label={t('teamManagement.roleLabel')}
            rules={[{ required: true, message: t('teamManagement.roleRequired') }]}
            initialValue="member"
          >
            <Select placeholder={t('teamManagement.rolePlaceholder')}>
              <Option value="member">{t('teamManagement.roles.member')}</Option>
              <Option value="admin">{t('teamManagement.roles.admin')}</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="message"
            label={t('teamManagement.inviteMessage')}
          >
            <Input.TextArea 
              rows={3} 
              placeholder={t('teamManagement.inviteMessagePlaceholder')} 
              maxLength={500}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {t('teamManagement.sendInvite')}
              </Button>
              <Button onClick={() => {
                setInviteModalVisible(false);
                form.resetFields();
              }}>
                {t('common.cancel')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default TeamManagement;
