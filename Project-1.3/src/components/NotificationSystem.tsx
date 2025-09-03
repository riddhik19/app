import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Bell, X, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Notification {
  id: string;
  title: string;
  message: string;
  notification_type: '1_hour' | '30_minutes' | '15_minutes' | 'booking';
  sent_at: string;
  read_at: string | null;
  user_type: 'passenger' | 'driver';
}

export const NotificationSystem = () => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = async () => {
    if (!profile) return;

    try {
      setLoading(true);
      // Fetch all notifications for the current user
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('sent_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      
      // Cast the data to our interface type
      const typedNotifications = (data || []).map(item => ({
        id: item.id,
        title: item.title,
        message: item.message,
        notification_type: item.notification_type as '1_hour' | '30_minutes' | '15_minutes' | 'booking',
        sent_at: item.sent_at,
        read_at: item.read_at,
        user_type: item.user_type as 'passenger' | 'driver'
      }));
      
      setNotifications(typedNotifications);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast({
        title: "Error",
        description: "Failed to load notifications",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', notificationId);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId
            ? { ...notif, read_at: new Date().toISOString() }
            : notif
        )
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadIds = notifications
        .filter(n => !n.read_at)
        .map(n => n.id);

      if (unreadIds.length === 0) return;

      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .in('id', unreadIds);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(notif =>
          !notif.read_at
            ? { ...notif, read_at: new Date().toISOString() }
            : notif
        )
      );
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const clearNotification = (notificationId: string) => {
    setNotifications(prev => prev.filter(notif => notif.id !== notificationId));
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case '1_hour': return 'bg-blue-500';
      case '30_minutes': return 'bg-yellow-500';
      case '15_minutes': return 'bg-red-500';
      case 'booking': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  useEffect(() => {
    if (profile) {
      fetchNotifications();
      
      // Set up real-time subscription for new notifications
      const channel = supabase
        .channel('notifications-realtime')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${profile.id}`
          },
          (payload) => {
            const newNotification: Notification = {
              id: payload.new.id,
              title: payload.new.title,
              message: payload.new.message,
              notification_type: payload.new.notification_type as '1_hour' | '30_minutes' | '15_minutes' | 'booking',
              sent_at: payload.new.sent_at,
              read_at: payload.new.read_at,
              user_type: payload.new.user_type as 'passenger' | 'driver'
            };
            
            setNotifications(prev => [newNotification, ...prev]);
            
            // Show toast for new notification
            toast({
              title: newNotification.title,
              description: newNotification.message.substring(0, 100) + (newNotification.message.length > 100 ? '...' : ''),
            });
          }
        );

      // Also listen for new bookings for drivers
      if (profile.role === 'driver') {
        channel.on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'bookings',
          },
          async (payload) => {
            // Check if this booking is for one of the driver's rides
            const { data: ride } = await supabase
              .from('rides')
              .select('*')
              .eq('id', payload.new.ride_id)
              .eq('driver_id', profile.id)
              .single();

            if (ride) {
              // Create a booking notification
              const bookingNotification: Notification = {
                id: `booking-${payload.new.id}`,
                title: 'New Booking!',
                message: `Someone booked ${payload.new.seats_booked} seat(s) on your ride from ${ride.from_city} to ${ride.to_city}. Remaining seats: ${ride.available_seats - payload.new.seats_booked}`,
                notification_type: 'booking',
                sent_at: new Date().toISOString(),
                read_at: null,
                user_type: 'driver'
              };

              setNotifications(prev => [bookingNotification, ...prev]);
              
              toast({
                title: "New Booking!",
                description: bookingNotification.message,
              });
            }
          }
        );
      }

      channel.subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [profile, toast]);

  const unreadCount = notifications.filter(n => !n.read_at).length;

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setShowNotifications(!showNotifications)}
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <Badge 
            variant="destructive" 
            className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </Badge>
        )}
      </Button>

      {showNotifications && (
        <>
          {/* Full screen backdrop */}
          <div 
            className="fixed inset-0 z-40 bg-black/50"
            onClick={() => setShowNotifications(false)}
          />
          
          {/* Centered Mobile Modal */}
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md max-h-[80vh] bg-white shadow-2xl rounded-xl overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 px-6 pt-6 border-b">
                <div>
                  <CardTitle className="text-lg font-semibold">Notifications</CardTitle>
                  {unreadCount > 0 && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={markAllAsRead}
                      className="text-xs h-8 px-3 text-primary hover:bg-primary/10"
                    >
                      <Check className="h-3 w-3 mr-1" />
                      Mark all read
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowNotifications(false)}
                    className="h-8 w-8 p-0 hover:bg-gray-100"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </CardHeader>
              
              <CardContent className="p-0">
                <ScrollArea className="h-[60vh] min-h-[300px]">
                  {loading ? (
                    <div className="p-8 text-center text-muted-foreground">
                      <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                      <p>Loading notifications...</p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground">
                      <Bell className="h-12 w-12 mx-auto mb-4 opacity-30" />
                      <p className="text-lg font-medium mb-2">No notifications</p>
                      <p className="text-sm">You're all caught up!</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {notifications.map((notification) => (
                        <div
                          key={notification.id}
                          className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors ${
                            !notification.read_at ? 'bg-blue-50/50' : ''
                          }`}
                          onClick={() => markAsRead(notification.id)}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-3 h-3 rounded-full mt-1.5 flex-shrink-0 ${getNotificationColor(
                                notification.notification_type
                              )}`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <p className="text-sm font-semibold text-gray-900 leading-tight mb-1">
                                    {notification.title}
                                  </p>
                                  <p className="text-sm text-gray-600 leading-relaxed mb-2">
                                    {notification.message}
                                  </p>
                                  <p className="text-xs text-gray-400">
                                    {new Date(notification.sent_at).toLocaleString('en-IN', {
                                      day: 'numeric',
                                      month: 'short',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  {!notification.read_at && (
                                    <div className="w-2 h-2 bg-primary rounded-full" />
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      clearNotification(notification.id);
                                    }}
                                    className="h-8 w-8 p-0 hover:bg-red-50 hover:text-red-600 rounded-full"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
              
              {/* Footer with action buttons */}
              <div className="border-t bg-gray-50 px-6 py-4">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowNotifications(false)}
                >
                  Close
                </Button>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};