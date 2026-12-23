import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { CheckInCodeScreen } from '@/components/screen/CheckInCodeScreen';

export default function CheckInCodePage() {
  return (
    <ProtectedPage roles={['reception', 'admin']}>{() => <CheckInCodeScreen />}</ProtectedPage>
  );
}
