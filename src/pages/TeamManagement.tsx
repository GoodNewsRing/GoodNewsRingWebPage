import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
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
      message.error('加载团队数据失败');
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
      message.success('邀请发送成功');
      setInviteModalVisible(false);
      form.resetFields();
      loadData();
    } catch (error: any) {
      console.error('Failed to invite member:', error);
      message.error(error.response?.data?.error || '邀请失败');
    }
  };

  // 移除成员
  const handleRemoveMember = async (memberId: number) => {
    try {
      await apiService.removeProductMember(productId, memberId);
      message.success('成员移除成功');
      loadData();
    } catch (error: any) {
      console.error('Failed to remove member:', error);
      message.error(error.response?.data?.error || '移除成员失败');
    }
  };

  // 取消邀请
  const handleCancelInvitation = async (invitationId: number) => {
    try {
      await apiService.cancelInvitation(invitationId);
      message.success('邀请已取消');
      loadData();
    } catch (error: any) {
      console.error('Failed to cancel invitation:', error);
      message.error(error.response?.data?.error || '取消邀请失败');
    }
  };

  // 成员表格列定义
  const memberColumns = [
    {
      title: '用户',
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
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => {
        const roleConfig = {
          owner: { color: 'red', text: '所有者' },
          admin: { color: 'orange', text: '管理员' },
          member: { color: 'blue', text: '成员' }
        };
        const config = roleConfig[role as keyof typeof roleConfig] || { color: 'default', text: role };
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: '加入时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ProductMember) => (
        record.role !== 'owner' ? (
          <Popconfirm
            title="确定要移除这个成员吗？"
            onConfirm={() => handleRemoveMember(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button 
              type="link" 
              danger 
              icon={<DeleteOutlined />}
              size="small"
            >
              移除
            </Button>
          </Popconfirm>
        ) : null
      ),
    },
  ];

  // 邀请表格列定义
  const invitationColumns = [
    {
      title: '邀请邮箱',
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
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => {
        const roleConfig = {
          admin: { color: 'orange', text: '管理员' },
          member: { color: 'blue', text: '成员' }
        };
        const config = roleConfig[role as keyof typeof roleConfig] || { color: 'default', text: role };
        return <Tag color={config.color}>{config.text}</Tag>;
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusConfig = {
          pending: { color: 'processing', icon: <ClockCircleOutlined />, text: '待处理' },
          accepted: { color: 'success', icon: <CheckCircleOutlined />, text: '已接受' },
          rejected: { color: 'error', icon: <CloseCircleOutlined />, text: '已拒绝' },
          expired: { color: 'default', icon: <ExclamationCircleOutlined />, text: '已过期' },
          canceled: { color: 'default', icon: <CloseCircleOutlined />, text: '已取消' }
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
      title: '邀请时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: '过期时间',
      dataIndex: 'expires_at',
      key: 'expires_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ProductInvitation) => (
        record.status === 'pending' ? (
          <Popconfirm
            title="确定要取消这个邀请吗？"
            onConfirm={() => handleCancelInvitation(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button 
              type="link" 
              danger 
              size="small"
            >
              取消邀请
            </Button>
          </Popconfirm>
        ) : null
      ),
    },
  ];

  return (
    <div className="team-management">
      <Card 
        title="团队成员管理" 
        extra={
          <Button 
            type="primary" 
            icon={<UserAddOutlined />}
            onClick={() => setInviteModalVisible(true)}
          >
            邀请成员
          </Button>
        }
      >
        <div className="team-section">
          <h3>当前成员</h3>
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
          <h3>邀请记录</h3>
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
        title="邀请新成员"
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
            label="邮箱地址"
            rules={[
              { required: true, message: '请输入邮箱地址' },
              { type: 'email', message: '请输入有效的邮箱地址' }
            ]}
          >
            <Input placeholder="请输入要邀请的用户邮箱" />
          </Form.Item>

          <Form.Item
            name="role"
            label="角色"
            rules={[{ required: true, message: '请选择角色' }]}
            initialValue="member"
          >
            <Select placeholder="请选择角色">
              <Option value="member">成员</Option>
              <Option value="admin">管理员</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="message"
            label="邀请消息"
          >
            <Input.TextArea 
              rows={3} 
              placeholder="可选：添加邀请消息" 
              maxLength={500}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                发送邀请
              </Button>
              <Button onClick={() => {
                setInviteModalVisible(false);
                form.resetFields();
              }}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default TeamManagement;
