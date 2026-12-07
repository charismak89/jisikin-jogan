import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../lib/cn';
import { LAB } from '../../lab';

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List ref={ref} className={cn('inline-flex gap-1 rounded-md bg-fill p-1', className)} {...props} />
));
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'h-9 rounded-10 px-3 text-label1 font-semibold text-fg-2 data-[state=active]:bg-card data-[state=active]:text-fg data-[state=active]:shadow-xs',
      LAB && 'transition-[background-color,color,box-shadow] duration-(--motion-moderate) ease-standard hover:text-fg',
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = 'TabsTrigger';

// 실험실(7.9-beta.2): 탭을 바꾸면 내용이 240ms 동안 나타난다(표준 A 2차). 메인 전환 PR 에서 LAB 조건을 지운다
export const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content ref={ref} className={cn(LAB && 'data-[state=active]:animate-fade-in', className)} {...props} />
));
TabsContent.displayName = 'TabsContent';
