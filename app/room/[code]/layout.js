import RoomProvider from '../../../lib/room';

export default function Layout({ children }) {
  return <RoomProvider>{children}</RoomProvider>;
}
