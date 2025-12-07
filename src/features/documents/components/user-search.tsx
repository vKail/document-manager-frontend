'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { apiClient } from '@/lib/api-client';
import { useDebounce } from '@/hooks/use-debounce';
import { User } from '@/types/user';

interface UserSearchProps {
  value: string[];
  onChange: (value: string[]) => void;
}

export function UserSearch({ value, onChange }: UserSearchProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedUsers, setSelectedUsers] = React.useState<User[]>([]);

  // Fetch users when query changes
  React.useEffect(() => {
    async function fetchUsers() {
      if (!debouncedQuery) {
        setUsers([]);
        return;
      }
      
      setLoading(true);
      try {
        const response = await apiClient.get('/users', {
          params: { q: debouncedQuery }
        });
        // Handle response structure if it's wrapped in data or just an array
        // Assuming response.data is the array of users based on standard axios usage
        // If the API returns { data: [...] }, we might need response.data.data
        // But based on previous files, apiClient handles decryption and returns parsed JSON.
        // I'll assume it returns the array directly or I'll check if I need to adjust.
        // Looking at api-client.ts, it returns response.data = JSON.parse(decrypted).
        // So if the backend returns [User...], then response.data is [User...].
        setUsers(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Error fetching users:', error);
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }

    fetchUsers();
  }, [debouncedQuery]);

  const handleSelect = (user: User) => {
    if (value.includes(user.id)) return;
    
    const newValue = [...value, user.id];
    onChange(newValue);
    setSelectedUsers([...selectedUsers, user]);
    setOpen(false);
    setQuery('');
  };

  const handleRemove = (userId: string) => {
    const newValue = value.filter((id) => id !== userId);
    onChange(newValue);
    setSelectedUsers(selectedUsers.filter((user) => user.id !== userId));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2 mb-2">
        {selectedUsers.map((user) => (
          <div
            key={user.id}
            className="flex items-center gap-1 bg-secondary text-secondary-foreground px-2 py-1 rounded-md text-sm"
          >
            <span>{user.name}</span>
            <button
              type="button"
              onClick={() => handleRemove(user.id)}
              className="text-muted-foreground hover:text-foreground ml-1"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between text-left font-normal"
          >
            <span className="text-muted-foreground">Buscar destinatarios...</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <Command shouldFilter={false}> 
            <CommandInput 
              placeholder="Buscar por nombre o email..." 
              value={query}
              onValueChange={setQuery}
            />
            <CommandList>
              {loading && <div className="py-6 text-center text-sm text-muted-foreground">Buscando...</div>}
              {!loading && users.length === 0 && query && (
                <CommandEmpty>No se encontraron usuarios.</CommandEmpty>
              )}
              <CommandGroup>
                {users.map((user) => (
                  <CommandItem
                    key={user.id}
                    value={user.id}
                    onSelect={() => handleSelect(user)}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value.includes(user.id) ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex flex-col">
                      <span className="font-medium">{user.name}</span>
                      <span className="text-xs text-muted-foreground">{user.email}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
